use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/primitive/bytearray
use cardano/address.{Address, Script, VerificationKey}
use cardano/assets.{AssetName, Assets, PolicyId, add, from_asset, from_lovelace}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}
use helpers.{
  mock_output_reference, test_settings_policy, test_settings_token_name,
  with_settings,
}
use protocol_settings

// Rent-to-own lease (spec/rent-to-own.md). One multi-purpose validator per
// lease: its hash is both the policy of the `lease` thread NFT / `equity`
// tokens and the script address of the escrow UTxO.

pub type LeaseDatum {
  resident: Address,
  operator: VerificationKeyHash,
  treasury: Address,
  installment: Int,
  equity_bps: Int,
  equity_target: Int,
  paid: Int,
  equity: Int,
}

pub type MintAction {
  Open
  Settle
}

pub type SpendAction {
  Pay
  Complete
  Exit
}

const lease_name = "lease"

const equity_name = "equity"

/// Equity share of one installment, in base units of the payment asset.
pub fn equity_share(d: LeaseDatum) -> Int {
  d.installment * d.equity_bps / 10000
}

/// The resident signs with the payment key of their address.
pub fn resident_key(d: LeaseDatum) -> VerificationKeyHash {
  expect VerificationKey(key) = d.resident.payment_credential
  key
}

fn credential_hash(address: Address) -> ByteArray {
  when address.payment_credential is {
    VerificationKey(h) -> h
    Script(h) -> h
  }
}

fn valid_terms(d: LeaseDatum) -> Bool {
  and {
    bytearray.length(resident_key(d)) == 28,
    bytearray.length(d.operator) == 28,
    bytearray.length(credential_hash(d.treasury)) == 28,
    d.installment > 0,
    d.equity_bps > 0,
    d.equity_bps < 10000,
    d.equity_target > 0,
    equity_share(d) > 0,
  }
}

fn signed(tx: Transaction, key: VerificationKeyHash) -> Bool {
  list.has(tx.extra_signatories, key)
}

fn holds_lease(output: Output, policy_id: PolicyId) -> Bool {
  output.address.payment_credential == Script(policy_id) && assets.quantity_of(
    output.value,
    policy_id,
    lease_name,
  ) == 1
}

/// Invariant 7: only lovelace, the thread NFT and the payment asset.
fn clean_value(
  output: Output,
  policy_id: PolicyId,
  pay_policy: PolicyId,
  pay_name: AssetName,
) -> Bool {
  let nft = from_asset(policy_id, lease_name, 1)
  let expected = if pay_policy == "" {
    nft
  } else {
    nft
      |> add(
          pay_policy,
          pay_name,
          assets.quantity_of(output.value, pay_policy, pay_name),
        )
  }
  assets.without_lovelace(output.value) == expected
}

fn minted(tx: Transaction, policy_id: PolicyId) -> Pairs<AssetName, Int> {
  tx.mint |> assets.tokens(policy_id) |> dict.to_pairs()
}

validator lease(
  seed: OutputReference,
  pay_policy: PolicyId,
  pay_name: AssetName,
  settings_policy: PolicyId,
  settings_token_name: AssetName,
) {
  mint(rdmr: MintAction, policy_id: PolicyId, tx: Transaction) {
    when rdmr is {
      Open -> {
        expect [out] = list.filter(
          tx.outputs,
          fn(o) { holds_lease(o, policy_id) },
        )
        expect InlineDatum(raw) = out.datum
        expect d: LeaseDatum = raw
        and {
          list.any(tx.inputs, fn(i) { i.output_reference == seed }),
          minted(tx, policy_id) == [Pair(lease_name, 1)],
          clean_value(out, policy_id, pay_policy, pay_name),
          d.paid == 0,
          d.equity == 0,
          valid_terms(d),
          signed(tx, resident_key(d)),
          signed(tx, d.operator),
        }
      }
      // Amounts are enforced by the spend handler of the lease input.
      Settle -> list.any(tx.inputs, fn(i) { holds_lease(i.output, policy_id) })
    }
  }

  spend(
    datum: Option<LeaseDatum>,
    rdmr: SpendAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(d) = datum
    expect Some(own) = transaction.find_input(tx.inputs, own_ref)
    expect Script(policy_id) = own.output.address.payment_credential
    expect holds_lease(own.output, policy_id)
    // ADA is ("", ""), which quantity_of resolves to lovelace.
    let paid_in = fn(o: Output) {
      assets.quantity_of(o.value, pay_policy, pay_name)
    }
    let paused = fn() {
      protocol_settings.read(tx, settings_policy, settings_token_name).pause_protocol
    }
    when rdmr is {
      Pay -> {
        let e = equity_share(d)
        let tag: Data = own_ref
        expect [cont] = list.filter(
          tx.outputs,
          fn(o) { o.address.payment_credential == Script(policy_id) },
        )
        expect InlineDatum(raw) = cont.datum
        expect next: LeaseDatum = raw
        and {
          !paused(),
          d.equity < d.equity_target,
          minted(tx, policy_id) == [Pair(equity_name, e)],
          cont.address == own.output.address,
          clean_value(cont, policy_id, pay_policy, pay_name),
          paid_in(cont) >= paid_in(own.output) + e,
          // For non-ADA leases a payer must not drain the escrow's lovelace.
          pay_policy == "" || assets.lovelace_of(cont.value) >= assets.lovelace_of(
            own.output.value,
          ),
          next == LeaseDatum { ..d, paid: d.paid + 1, equity: d.equity + e },
          list.any(
            tx.outputs,
            fn(o) {
              and {
                o.address == d.treasury,
                paid_in(o) >= d.installment - e,
                o.datum == InlineDatum(tag),
              }
            },
          ),
          list.any(
            tx.outputs,
            fn(o) {
              o.address == d.resident && assets.quantity_of(
                o.value,
                policy_id,
                equity_name,
              ) >= e
            },
          ),
        }
      }
      Complete -> and {
          !paused(),
          d.equity >= d.equity_target,
          signed(tx, resident_key(d)),
          signed(tx, d.operator),
          minted(tx, policy_id) == [Pair(lease_name, -1)],
        }
      // Never gated by pause: savings cannot be trapped (invariant 5).
      Exit -> {
        let burn = if d.equity == 0 {
          [Pair(lease_name, -1)]
        } else {
          [Pair(equity_name, -d.equity), Pair(lease_name, -1)]
        }
        signed(tx, resident_key(d)) && minted(tx, policy_id) == burn
      }
    }
  }

  else(_) {
    fail
  }
}

// --------------------------------- TESTS --------------------------------------

const policy = #"22222222222222222222222222222222222222222222222222222222"

const resident_vkh = #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

const operator = #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

const treasury_key = #"cccccccccccccccccccccccccccccccccccccccccccccccccccccccc"

const tusdm_policy = #"33333333333333333333333333333333333333333333333333333333"

const ada: (PolicyId, AssetName) = ("", "")

const tusdm: (PolicyId, AssetName) = (tusdm_policy, "tUSDM")

fn pay_value(pay: (PolicyId, AssetName), quantity: Int) -> Assets {
  if pay.1st == "" {
    from_lovelace(quantity)
  } else {
    from_asset(pay.1st, pay.2nd, quantity)
  }
}

// installment 1 unit, 25% equity => e = 0.25, rent = 0.75 (base units).
fn terms(paid: Int, equity: Int) -> LeaseDatum {
  LeaseDatum {
    resident,
    operator,
    treasury,
    installment: 1_000_000,
    equity_bps: 2_500,
    equity_target: 500_000,
    paid,
    equity,
  }
}

fn lease_output(pay: (PolicyId, AssetName), d: LeaseDatum) -> Output {
  let raw: Data = d
  Output {
    address: address.from_script(policy),
    value: from_lovelace(2_000_000)
      |> assets.merge(pay_value(pay, d.equity))
      |> add(policy, lease_name, 1),
    datum: InlineDatum(raw),
    reference_script: None,
  }
}

const resident: Address =
  address.from_verification_key(resident_vkh)
    |> address.with_delegation_key(
        #"dddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
      )

const treasury: Address = address.from_verification_key(treasury_key)

fn key_output(addr: Address, value: Assets) -> Output {
  Output { address: addr, value, datum: NoDatum, reference_script: None }
}

fn lease_input(pay: (PolicyId, AssetName), d: LeaseDatum) -> Input {
  Input {
    output_reference: mock_output_reference(1),
    output: lease_output(pay, d),
  }
}

fn run_mint(
  pay: (PolicyId, AssetName),
  rdmr: MintAction,
  tx: Transaction,
) -> Bool {
  lease.mint(
    mock_output_reference(0),
    pay.1st,
    pay.2nd,
    test_settings_policy,
    test_settings_token_name,
    rdmr,
    policy,
    tx,
  )
}

fn run_spend(
  pay: (PolicyId, AssetName),
  d: LeaseDatum,
  rdmr: SpendAction,
  tx: Transaction,
) -> Bool {
  lease.spend(
    mock_output_reference(0),
    pay.1st,
    pay.2nd,
    test_settings_policy,
    test_settings_token_name,
    Some(d),
    rdmr,
    mock_output_reference(1),
    tx,
  )
}

fn open_tx(d: LeaseDatum) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [
      Input {
        output_reference: mock_output_reference(0),
        output: key_output(
          address.from_verification_key(operator),
          from_lovelace(5_000_000),
        ),
      },
    ],
    outputs: [lease_output(ada, d)],
    mint: from_asset(policy, lease_name, 1),
    extra_signatories: [resident_vkh, operator],
  }
}

fn pay_tx(pay: (PolicyId, AssetName), d: LeaseDatum) -> Transaction {
  let tag: Data = mock_output_reference(1)
  Transaction {
    ..placeholder,
    inputs: [lease_input(pay, d)],
    outputs: [
      lease_output(
        pay,
        LeaseDatum { ..d, paid: d.paid + 1, equity: d.equity + 250_000 },
      ),
      Output {
        ..key_output(treasury, pay_value(pay, 750_000)),
        datum: InlineDatum(tag),
      },
      key_output(
        resident,
        from_lovelace(2_000_000) |> add(policy, equity_name, 250_000),
      ),
    ],
    mint: from_asset(policy, equity_name, 250_000),
  }
    |> with_settings(False)
}

fn settle_tx(d: LeaseDatum, mint: Assets) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [lease_input(ada, d)],
    outputs: [key_output(treasury, from_lovelace(2_000_000 + d.equity))],
    mint,
    extra_signatories: [resident_vkh, operator],
  }
}

test open_succeeds() {
  run_mint(ada, Open, open_tx(terms(0, 0)))
}

test open_succeeds_tusdm() {
  run_mint(tusdm, Open, open_tx(terms(0, 0)))
}

test open_fails_without_seed() fail {
  run_mint(ada, Open, Transaction { ..open_tx(terms(0, 0)), inputs: [] })
}

test open_fails_without_operator_signature() fail {
  run_mint(
    ada,
    Open,
    Transaction { ..open_tx(terms(0, 0)), extra_signatories: [resident_vkh] },
  )
}

test open_fails_with_full_equity_share() fail {
  run_mint(ada, Open, open_tx(LeaseDatum { ..terms(0, 0), equity_bps: 10_000 }))
}

test open_fails_with_prefunded_equity() fail {
  run_mint(ada, Open, open_tx(terms(0, 1)))
}

test pay_succeeds_ada() {
  let tx = pay_tx(ada, terms(0, 0))
  run_mint(ada, Settle, tx) && run_spend(ada, terms(0, 0), Pay, tx)
}

test pay_succeeds_tusdm() {
  let tx = pay_tx(tusdm, terms(0, 0))
  run_mint(tusdm, Settle, tx) && run_spend(tusdm, terms(0, 0), Pay, tx)
}

test pay_fails_with_token_dust_tusdm() fail {
  let tx = pay_tx(tusdm, terms(0, 0))
  expect [cont, rent, eq] = tx.outputs
  let dusty = Output {
    ..cont,
    value: cont.value
      |> add(
          #"44444444444444444444444444444444444444444444444444444444",
          "junk",
          1,
        ),
  }
  run_spend(
    tusdm,
    terms(0, 0),
    Pay,
    Transaction { ..tx, outputs: [dusty, rent, eq] },
  )
}

test pay_fails_escrow_in_ada_for_tusdm_lease() fail {
  let tx = pay_tx(tusdm, terms(0, 0))
  expect [cont, rent, eq] = tx.outputs
  let in_ada = Output {
    ..cont,
    value: from_lovelace(2_250_000) |> add(policy, lease_name, 1),
  }
  run_spend(
    tusdm,
    terms(0, 0),
    Pay,
    Transaction { ..tx, outputs: [in_ada, rent, eq] },
  )
}

test pay_fails_when_paused() fail {
  run_spend(
    ada,
    terms(0, 0),
    Pay,
    pay_tx(ada, terms(0, 0)) |> with_settings(True),
  )
}

test pay_fails_minting_extra_equity() fail {
  run_spend(
    ada,
    terms(0, 0),
    Pay,
    Transaction {
      ..pay_tx(ada, terms(0, 0)),
      mint: from_asset(policy, equity_name, 250_001),
    },
  )
}

test pay_fails_without_treasury_tag() fail {
  let tx = pay_tx(ada, terms(0, 0))
  expect [cont, rent, eq] = tx.outputs
  run_spend(
    ada,
    terms(0, 0),
    Pay,
    Transaction { ..tx, outputs: [cont, Output { ..rent, datum: NoDatum }, eq] },
  )
}

test pay_fails_changing_terms() fail {
  let tx = pay_tx(ada, terms(0, 0))
  expect [_, rent, eq] = tx.outputs
  let tampered = lease_output(
    ada,
    LeaseDatum { ..terms(1, 250_000), treasury: resident },
  )
  run_spend(
    ada,
    terms(0, 0),
    Pay,
    Transaction { ..tx, outputs: [tampered, rent, eq] },
  )
}

test pay_fails_after_target() fail {
  run_spend(ada, terms(2, 500_000), Pay, pay_tx(ada, terms(2, 500_000)))
}

test complete_succeeds() {
  let tx = settle_tx(terms(2, 500_000), from_asset(policy, lease_name, -1))
    |> with_settings(False)
  run_mint(ada, Settle, tx) && run_spend(ada, terms(2, 500_000), Complete, tx)
}

test complete_fails_below_target() fail {
  let tx = settle_tx(terms(1, 250_000), from_asset(policy, lease_name, -1))
    |> with_settings(False)
  run_spend(ada, terms(1, 250_000), Complete, tx)
}

test exit_succeeds_while_paused_without_settings() {
  let burn = from_asset(policy, lease_name, -1)
    |> add(policy, equity_name, -250_000)
  let tx = Transaction {
    ..settle_tx(terms(1, 250_000), burn),
    extra_signatories: [resident_vkh],
  }
  run_spend(ada, terms(1, 250_000), Exit, tx)
}

test exit_succeeds_with_no_equity() {
  run_spend(
    ada,
    terms(0, 0),
    Exit,
    settle_tx(terms(0, 0), from_asset(policy, lease_name, -1)),
  )
}

test exit_fails_without_burning_equity() fail {
  run_spend(
    ada,
    terms(1, 250_000),
    Exit,
    settle_tx(terms(1, 250_000), from_asset(policy, lease_name, -1)),
  )
}

test exit_fails_without_resident_signature() fail {
  let burn = from_asset(policy, lease_name, -1)
    |> add(policy, equity_name, -250_000)
  let tx = Transaction {
    ..settle_tx(terms(1, 250_000), burn),
    extra_signatories: [operator],
  }
  run_spend(ada, terms(1, 250_000), Exit, tx)
}

fn rent_to(tx: Transaction, addr: Address) -> Transaction {
  expect [cont, rent, eq] = tx.outputs
  Transaction { ..tx, outputs: [cont, Output { ..rent, address: addr }, eq] }
}

test pay_fails_rent_to_other_stake_credential() fail {
  let tx = pay_tx(ada, terms(0, 0))
  let mangled = treasury
    |> address.with_delegation_key(
        #"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      )
  run_spend(ada, terms(0, 0), Pay, rent_to(tx, mangled))
}

test pay_fails_equity_to_other_stake_credential() fail {
  let tx = pay_tx(ada, terms(0, 0))
  expect [cont, rent, eq] = tx.outputs
  let mangled = address.from_verification_key(resident_vkh)
    |> address.with_delegation_key(
        #"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee",
      )
  run_spend(
    ada,
    terms(0, 0),
    Pay,
    Transaction {
      ..tx,
      outputs: [cont, rent, Output { ..eq, address: mangled }],
    },
  )
}

test pay_succeeds_to_script_treasury() {
  let fund = address.from_script(
    #"55555555555555555555555555555555555555555555555555555555",
  )
  let d = LeaseDatum { ..terms(0, 0), treasury: fund }
  let tx = pay_tx(ada, d)
  expect [cont, _, _] = tx.outputs
  let tx = rent_to(tx, fund)
  let next = LeaseDatum { ..d, paid: 1, equity: 250_000 }
  let fixed = Transaction {
    ..tx,
    outputs: [lease_output(ada, next), ..list.drop(tx.outputs, 1)],
  }
  cont.address == address.from_script(policy) && run_spend(ada, d, Pay, fixed)
}

test open_fails_with_script_resident() fail {
  run_mint(
    ada,
    Open,
    open_tx(
      LeaseDatum { ..terms(0, 0), resident: address.from_script(resident_vkh) },
    ),
  )
}

test open_fails_with_short_operator_hash() fail {
  let short = #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
  run_mint(
    ada,
    Open,
    Transaction {
      ..open_tx(LeaseDatum { ..terms(0, 0), operator: short }),
      extra_signatories: [resident_vkh, short],
    },
  )
}

test settle_fails_without_lease_input() fail {
  run_mint(
    ada,
    Settle,
    Transaction {
      ..placeholder,
      inputs: [
        Input {
          output_reference: mock_output_reference(0),
          output: key_output(treasury, from_lovelace(5_000_000)),
        },
      ],
      mint: from_asset(policy, equity_name, 1),
    },
  )
}

test settle_fails_with_lease_as_reference_input() fail {
  run_mint(
    ada,
    Settle,
    Transaction {
      ..placeholder,
      reference_inputs: [lease_input(ada, terms(0, 0))],
      mint: from_asset(policy, equity_name, 1),
    },
  )
}

test pay_fails_draining_lovelace_tusdm() fail {
  let tx = pay_tx(tusdm, terms(0, 0))
  expect [cont, rent, eq] = tx.outputs
  let drained = Output {
    ..cont,
    value: from_lovelace(1_000_000)
      |> add(tusdm_policy, "tUSDM", 250_000)
      |> add(policy, lease_name, 1),
  }
  run_spend(
    tusdm,
    terms(0, 0),
    Pay,
    Transaction { ..tx, outputs: [drained, rent, eq] },
  )
}
