use aiken/collection/dict
use aiken/collection/list
use aiken/collection/pairs
use aiken/crypto.{VerificationKeyHash}
use aiken/interval.{Finite, Interval, IntervalBound}
use aiken/primitive/bytearray
use aire.{FundDatum, LeaseDatum, equity_share, fund_name, lease_name}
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

pub type MintAction {
  Open
  Settle
}

pub type SpendAction {
  Pay
  Complete
  Exit
  Default
}

const equity_name = "equity"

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
    d.period > 0,
    d.due > 0,
    d.principal >= 0,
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

/// A lease that claims `principal > 0` is financed by its treasury fund in the
/// same transaction: the fund state hands out exactly `principal`, records it
/// as this lease's position, and the seller (a key address) receives at least
/// that much. The fund enforces the same from its side (spec/fund.md, Deploy).
fn financed(
  tx: Transaction,
  d: LeaseDatum,
  policy_id: PolicyId,
  paid_in: fn(Output) -> Int,
) -> Bool {
  if d.principal == 0 {
    True
  } else {
    when d.treasury.payment_credential is {
      VerificationKey(_) -> False
      Script(fund) -> {
        let is_state = fn(o: Output) {
          o.address == d.treasury && assets.quantity_of(
            o.value,
            fund,
            fund_name,
          ) == 1
        }
        expect [state_in] = list.filter(tx.inputs, fn(i) { is_state(i.output) })
        expect [state_out] = list.filter(tx.outputs, is_state)
        expect InlineDatum(raw) = state_out.datum
        expect next: FundDatum = raw
        and {
          paid_in(state_in.output) - paid_in(state_out) == d.principal,
          pairs.get_first(next.positions, policy_id) == Some(d.principal),
          when d.seller.payment_credential is {
            VerificationKey(_) -> True
            Script(_) -> False
          },
          list.any(
            tx.outputs,
            fn(o) { o.address == d.seller && paid_in(o) >= d.principal },
          ),
        }
      }
    }
  }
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
          // No savings outside the equity counter (ADA escrows only hold min-UTxO).
          pay_policy == "" || assets.quantity_of(
            out.value,
            pay_policy,
            pay_name,
          ) == 0,
          d.paid == 0,
          d.equity == 0,
          valid_terms(d),
          signed(tx, resident_key(d)),
          signed(tx, d.operator),
          financed(
            tx,
            d,
            policy_id,
            fn(o) { assets.quantity_of(o.value, pay_policy, pay_name) },
          ),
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
    // At least `amount` of the payment asset reaches `to`, tagged with this
    // lease's out-ref so one output cannot satisfy two leases (invariant 6).
    let tag: Data = own_ref
    let delivers = fn(to: Address, amount: Int) {
      list.any(
        tx.outputs,
        fn(o) {
          and {
            o.address == to,
            paid_in(o) >= amount,
            o.datum == InlineDatum(tag),
          }
        },
      )
    }
    // Rent (Pay) or escrow (Complete) reaching the treasury. A key treasury
    // gets a tagged output. A script treasury is the investor fund: its state
    // UTxO (the one holding the `fund` thread NFT under the script's own
    // policy) is spent and recreated at the same address with the payment
    // asset grown by exactly `amount`, and no fund share is minted or burned
    // (spec/fund.md).
    let into_treasury = fn(amount: Int) {
      when d.treasury.payment_credential is {
        VerificationKey(_) -> delivers(d.treasury, amount)
        Script(fund) -> {
          let is_state = fn(o: Output) {
            o.address == d.treasury && assets.quantity_of(
              o.value,
              fund,
              fund_name,
            ) == 1
          }
          expect [state_in] = list.filter(
            tx.inputs,
            fn(i) { is_state(i.output) },
          )
          expect [state_out] = list.filter(tx.outputs, is_state)
          and {
            paid_in(state_out) == paid_in(state_in.output) + amount,
            dict.is_empty(assets.tokens(tx.mint, fund)),
          }
        }
      }
    }
    let equity_of = fn(v: Assets) {
      assets.quantity_of(v, policy_id, equity_name)
    }
    when rdmr is {
      Pay -> {
        let e = equity_share(d)
        // Equity already in the inputs plus the minted e must all reach the
        // resident, so held tokens cannot stand in for the new ones.
        let held = list.foldl(
          tx.inputs,
          0,
          fn(i, acc) { acc + equity_of(i.output.value) },
        )
        let to_resident = list.foldl(
          tx.outputs,
          0,
          fn(o, acc) {
            if o.address == d.resident {
              acc + equity_of(o.value)
            } else {
              acc
            }
          },
        )
        // Finite lower bound strictly before `due`. No upper bound: a late Pay
        // stays valid until the operator Defaults (spec invariant 3).
        expect  
            Interval {
              lower_bound: IntervalBound { bound_type: Finite(now), .. },
              ..
            }
          = tx.validity_range
        expect [cont] = list.filter(
          tx.outputs,
          fn(o) { o.address.payment_credential == Script(policy_id) },
        )
        expect InlineDatum(raw) = cont.datum
        expect next: LeaseDatum = raw
        and {
          now < d.due,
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
          next == LeaseDatum {
            ..d,
            paid: d.paid + 1,
            equity: d.equity + e,
            due: d.due + d.period,
          },
          into_treasury(d.installment - e),
          to_resident >= held + e,
        }
      }
      Complete -> and {
          !paused(),
          d.equity >= d.equity_target,
          signed(tx, resident_key(d)),
          signed(tx, d.operator),
          minted(tx, policy_id) == [Pair(lease_name, -1)],
          into_treasury(paid_in(own.output)),
        }
      // Never gated by pause: savings cannot be trapped (invariant 5).
      Exit -> {
        let burn = if d.equity == 0 {
          [Pair(lease_name, -1)]
        } else {
          [Pair(equity_name, -d.equity), Pair(lease_name, -1)]
        }
        and {
          signed(tx, resident_key(d)),
          minted(tx, policy_id) == burn,
          delivers(d.resident, paid_in(own.output)),
        }
      }
      // Missed installment: the operator closes the lease and the savings go
      // back to the resident. Never gated by pause (invariant 5). Equity tokens
      // stay with the resident as the record of what was paid.
      Default -> {
        expect  
            Interval {
              lower_bound: IntervalBound { bound_type: Finite(now), .. },
              ..
            }
          = tx.validity_range
        and {
          now > d.due,
          signed(tx, d.operator),
          minted(tx, policy_id) == [Pair(lease_name, -1)],
          delivers(d.resident, paid_in(own.output)),
        }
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
    period: 1_000,
    due: 10_000,
    seller: treasury,
    principal: 0,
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
        LeaseDatum {
          ..d,
          paid: d.paid + 1,
          equity: d.equity + 250_000,
          due: d.due + d.period,
        },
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
    // Pay needs a finite lower bound before `due`.
    validity_range: interval.after(d.due - 1),
  }
    |> with_settings(False)
}

// Releases the whole ADA escrow to `to`, tagged with the lease out-ref.
fn settle_tx(d: LeaseDatum, mint: Assets, to: Address) -> Transaction {
  let tag: Data = mock_output_reference(1)
  Transaction {
    ..placeholder,
    inputs: [lease_input(ada, d)],
    outputs: [
      Output {
        ..key_output(to, from_lovelace(2_000_000 + d.equity)),
        datum: InlineDatum(tag),
      },
    ],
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
  let tx = settle_tx(
    terms(2, 500_000),
    from_asset(policy, lease_name, -1),
    treasury,
  )
    |> with_settings(False)
  run_mint(ada, Settle, tx) && run_spend(ada, terms(2, 500_000), Complete, tx)
}

test complete_fails_below_target() fail {
  let tx = settle_tx(
    terms(1, 250_000),
    from_asset(policy, lease_name, -1),
    treasury,
  )
    |> with_settings(False)
  run_spend(ada, terms(1, 250_000), Complete, tx)
}

test exit_succeeds_while_paused_without_settings() {
  let burn = from_asset(policy, lease_name, -1)
    |> add(policy, equity_name, -250_000)
  let tx = Transaction {
    ..settle_tx(terms(1, 250_000), burn, resident),
    extra_signatories: [resident_vkh],
  }
  run_spend(ada, terms(1, 250_000), Exit, tx)
}

test exit_succeeds_with_no_equity() {
  run_spend(
    ada,
    terms(0, 0),
    Exit,
    settle_tx(terms(0, 0), from_asset(policy, lease_name, -1), resident),
  )
}

test exit_fails_without_burning_equity() fail {
  run_spend(
    ada,
    terms(1, 250_000),
    Exit,
    settle_tx(terms(1, 250_000), from_asset(policy, lease_name, -1), resident),
  )
}

test exit_fails_without_resident_signature() fail {
  let burn = from_asset(policy, lease_name, -1)
    |> add(policy, equity_name, -250_000)
  let tx = Transaction {
    ..settle_tx(terms(1, 250_000), burn, resident),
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

// A tagged rent output at a script treasury no longer counts: the state
// UTxO must be spent and grown in the same transaction.
test pay_fails_to_script_treasury_without_state_input() fail {
  let d = LeaseDatum { ..terms(0, 0), treasury: fund_addr }
  let tx = pay_tx(ada, d)
  expect [_, _, eq] = tx.outputs
  let tag: Data = mock_output_reference(1)
  let next = LeaseDatum { ..d, paid: 1, equity: 250_000, due: d.due + d.period }
  run_spend(
    ada,
    d,
    Pay,
    Transaction {
      ..tx,
      outputs: [
        lease_output(ada, next),
        Output {
          ..key_output(fund_addr, from_lovelace(750_000)),
          datum: InlineDatum(tag),
        },
        eq,
      ],
    },
  )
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

// --- Escrow destinations, held equity and prefunding (audit fixes) ---

fn completed(to: Address) -> Transaction {
  settle_tx(terms(2, 500_000), from_asset(policy, lease_name, -1), to)
    |> with_settings(False)
}

fn exited(to: Address) -> Transaction {
  let burn = from_asset(policy, lease_name, -1)
    |> add(policy, equity_name, -250_000)
  Transaction {
    ..settle_tx(terms(1, 250_000), burn, to),
    extra_signatories: [resident_vkh],
  }
}

test complete_fails_escrow_to_resident() fail {
  run_spend(ada, terms(2, 500_000), Complete, completed(resident))
}

test complete_fails_without_tag() fail {
  let tx = completed(treasury)
  expect [escrow] = tx.outputs
  run_spend(
    ada,
    terms(2, 500_000),
    Complete,
    Transaction { ..tx, outputs: [Output { ..escrow, datum: NoDatum }] },
  )
}

test complete_fails_short_escrow() fail {
  let tx = completed(treasury)
  expect [escrow] = tx.outputs
  run_spend(
    ada,
    terms(2, 500_000),
    Complete,
    Transaction {
      ..tx,
      outputs: [Output { ..escrow, value: from_lovelace(2_499_999) }],
    },
  )
}

test complete_fails_when_paused() fail {
  run_spend(
    ada,
    terms(2, 500_000),
    Complete,
    completed(treasury) |> with_settings(True),
  )
}

test complete_fails_without_operator_signature() fail {
  run_spend(
    ada,
    terms(2, 500_000),
    Complete,
    Transaction { ..completed(treasury), extra_signatories: [resident_vkh] },
  )
}

test exit_fails_escrow_to_treasury() fail {
  run_spend(ada, terms(1, 250_000), Exit, exited(treasury))
}

test exit_fails_without_tag() fail {
  let tx = exited(resident)
  expect [escrow] = tx.outputs
  run_spend(
    ada,
    terms(1, 250_000),
    Exit,
    Transaction { ..tx, outputs: [Output { ..escrow, datum: NoDatum }] },
  )
}

fn with_held_equity(tx: Transaction, held: Int) -> Transaction {
  let wallet = Input {
    output_reference: mock_output_reference(7),
    output: key_output(
      resident,
      from_lovelace(2_000_000) |> add(policy, equity_name, held),
    ),
  }
  Transaction { ..tx, inputs: [wallet, ..tx.inputs] }
}

test pay_succeeds_returning_held_equity() {
  let tx = pay_tx(ada, terms(1, 250_000)) |> with_held_equity(250_000)
  expect [cont, rent, eq] = tx.outputs
  let all_back = Output {
    ..eq,
    value: eq.value |> add(policy, equity_name, 250_000),
  }
  run_spend(
    ada,
    terms(1, 250_000),
    Pay,
    Transaction { ..tx, outputs: [cont, rent, all_back] },
  )
}

test pay_fails_new_equity_elsewhere_with_held_equity() fail {
  // The resident output only carries the old tokens; the minted ones leave.
  let tx = pay_tx(ada, terms(1, 250_000)) |> with_held_equity(250_000)
  expect [cont, rent, eq] = tx.outputs
  let elsewhere = Output { ..eq, address: treasury }
  run_spend(
    ada,
    terms(1, 250_000),
    Pay,
    Transaction { ..tx, outputs: [cont, rent, eq, elsewhere] },
  )
}

test open_fails_with_prefunded_tusdm() fail {
  let tx = open_tx(terms(0, 0))
  expect [out] = tx.outputs
  let prefunded = Output {
    ..out,
    value: out.value |> add(tusdm_policy, "tUSDM", 1),
  }
  run_mint(tusdm, Open, Transaction { ..tx, outputs: [prefunded] })
}

// ---- Default ----

// Default after `due`: operator signs, NFT burned, escrow back to the resident.
fn default_tx(d: LeaseDatum, from: Int) -> Transaction {
  Transaction {
    ..settle_tx(d, from_asset(policy, lease_name, -1), resident),
    extra_signatories: [operator],
    validity_range: interval.after(from),
  }
}

test default_succeeds_after_due() {
  let d = terms(1, 250_000)
  let tx = default_tx(d, d.due + 1)
  run_mint(ada, Settle, tx) && run_spend(ada, d, Default, tx)
}

test default_succeeds_while_paused() {
  let d = terms(1, 250_000)
  run_spend(ada, d, Default, default_tx(d, d.due + 1) |> with_settings(True))
}

test default_fails_at_due() fail {
  let d = terms(1, 250_000)
  run_spend(ada, d, Default, default_tx(d, d.due))
}

test default_fails_without_lower_bound() fail {
  let d = terms(1, 250_000)
  run_spend(
    ada,
    d,
    Default,
    Transaction {
      ..default_tx(d, d.due + 1),
      validity_range: interval.everything,
    },
  )
}

test default_fails_without_operator_signature() fail {
  let d = terms(1, 250_000)
  run_spend(
    ada,
    d,
    Default,
    Transaction {
      ..default_tx(d, d.due + 1),
      extra_signatories: [resident_vkh],
    },
  )
}

test default_fails_escrow_to_treasury() fail {
  let d = terms(1, 250_000)
  run_spend(
    ada,
    d,
    Default,
    Transaction {
      ..settle_tx(d, from_asset(policy, lease_name, -1), treasury),
      extra_signatories: [operator],
      validity_range: interval.after(d.due + 1),
    },
  )
}

test default_fails_without_burning_nft() fail {
  let d = terms(1, 250_000)
  run_spend(
    ada,
    d,
    Default,
    Transaction { ..default_tx(d, d.due + 1), mint: assets.zero },
  )
}

test pay_fails_without_advancing_due() fail {
  let tx = pay_tx(ada, terms(0, 0))
  expect [cont, rent, eq] = tx.outputs
  let stale_raw: Data = LeaseDatum { ..terms(0, 0), paid: 1, equity: 250_000 }
  let stale = Output { ..cont, datum: InlineDatum(stale_raw) }
  run_spend(
    ada,
    terms(0, 0),
    Pay,
    Transaction { ..tx, outputs: [stale, rent, eq] },
  )
}

test open_fails_with_zero_period() fail {
  run_mint(ada, Open, open_tx(LeaseDatum { ..terms(0, 0), period: 0 }))
}

// ---- Pay validity: finite lower bound strictly before `due` ----

test pay_succeeds_prepaying_well_before_due() {
  let d = terms(0, 0)
  run_spend(
    ada,
    d,
    Pay,
    Transaction { ..pay_tx(ada, d), validity_range: interval.after(0) },
  )
}

test pay_fails_without_lower_bound() fail {
  let d = terms(0, 0)
  run_spend(
    ada,
    d,
    Pay,
    Transaction { ..pay_tx(ada, d), validity_range: interval.everything },
  )
}

test pay_fails_at_due() fail {
  let d = terms(0, 0)
  run_spend(
    ada,
    d,
    Pay,
    Transaction { ..pay_tx(ada, d), validity_range: interval.after(d.due) },
  )
}

test pay_fails_after_due() fail {
  let d = terms(0, 0)
  run_spend(
    ada,
    d,
    Pay,
    Transaction { ..pay_tx(ada, d), validity_range: interval.after(d.due + 1) },
  )
}

// ---- Thin Settle mint: the spend rejects a bad amount ----

test settle_mint_cannot_slip_extra_equity_past_pay() fail {
  let tx = Transaction {
    ..pay_tx(ada, terms(0, 0)),
    mint: from_asset(policy, equity_name, 250_001),
  }
  run_mint(ada, Settle, tx) && run_spend(ada, terms(0, 0), Pay, tx)
}

// ---- Equity is a receipt: only Exit burns it ----

test complete_fails_burning_equity() fail {
  let tx = settle_tx(
    terms(2, 500_000),
    from_asset(policy, lease_name, -1) |> add(policy, equity_name, -500_000),
    treasury,
  )
    |> with_settings(False)
  run_spend(ada, terms(2, 500_000), Complete, tx)
}

test default_fails_burning_equity() fail {
  let d = terms(1, 250_000)
  run_spend(
    ada,
    d,
    Default,
    Transaction {
      ..default_tx(d, d.due + 1),
      mint: from_asset(policy, lease_name, -1)
        |> add(policy, equity_name, -250_000),
    },
  )
}

test complete_and_default_burn_only_the_nft_exit_burns_equity() {
  let only_nft = from_asset(policy, lease_name, -1)
  let d = terms(1, 250_000)
  and {
    run_spend(
      ada,
      terms(2, 500_000),
      Complete,
      settle_tx(terms(2, 500_000), only_nft, treasury) |> with_settings(False),
    ),
    run_spend(ada, d, Default, default_tx(d, d.due + 1)),
    run_spend(ada, d, Exit, exited(resident)),
  }
}

// ---- Script treasury: the lease grows the fund state in the same tx ----

const fund_hash = #"55555555555555555555555555555555555555555555555555555555"

const fund_addr: Address = address.from_script(fund_hash)

const fund_ref: OutputReference = mock_output_reference(5)

fn fund_state(pay: (PolicyId, AssetName), amount: Int) -> Output {
  let raw: Data = 7
  Output {
    address: fund_addr,
    value: from_lovelace(2_000_000)
      |> assets.merge(pay_value(pay, amount))
      |> add(fund_hash, fund_name, 1),
    datum: InlineDatum(raw),
    reference_script: None,
  }
}

// Pay into the fund: lease + fund state in, lease + grown state + equity out.
fn fund_pay_tx(pay: (PolicyId, AssetName), grow: Int) -> Transaction {
  let d = LeaseDatum { ..terms(0, 0), treasury: fund_addr }
  let next = LeaseDatum { ..d, paid: 1, equity: 250_000, due: d.due + d.period }
  Transaction {
    ..placeholder,
    inputs: [
      lease_input(pay, d),
      Input { output_reference: fund_ref, output: fund_state(pay, 10_000_000) },
    ],
    outputs: [
      lease_output(pay, next),
      fund_state(pay, 10_000_000 + grow),
      key_output(
        resident,
        from_lovelace(2_000_000) |> add(policy, equity_name, 250_000),
      ),
    ],
    mint: from_asset(policy, equity_name, 250_000),
    validity_range: interval.after(d.due - 1),
  }
    |> with_settings(False)
}

fn fund_terms(paid: Int, equity: Int) -> LeaseDatum {
  LeaseDatum { ..terms(paid, equity), treasury: fund_addr }
}

test pay_succeeds_growing_fund_state_by_rent_tusdm() {
  run_spend(tusdm, fund_terms(0, 0), Pay, fund_pay_tx(tusdm, 750_000))
}

test pay_succeeds_growing_fund_state_by_rent_ada() {
  run_spend(ada, fund_terms(0, 0), Pay, fund_pay_tx(ada, 750_000))
}

test pay_fails_growing_fund_state_by_less_than_rent() fail {
  run_spend(tusdm, fund_terms(0, 0), Pay, fund_pay_tx(tusdm, 749_999))
}

test pay_fails_growing_fund_state_by_more_than_rent() fail {
  run_spend(tusdm, fund_terms(0, 0), Pay, fund_pay_tx(tusdm, 750_001))
}

test pay_fails_without_consuming_fund_state() fail {
  let tx = fund_pay_tx(tusdm, 750_000)
  expect [lease_in, _] = tx.inputs
  run_spend(
    tusdm,
    fund_terms(0, 0),
    Pay,
    Transaction { ..tx, inputs: [lease_in] },
  )
}

test pay_fails_when_fund_shares_change() fail {
  let tx = fund_pay_tx(tusdm, 750_000)
  run_spend(
    tusdm,
    fund_terms(0, 0),
    Pay,
    Transaction { ..tx, mint: tx.mint |> add(fund_hash, "share", 1) },
  )
}

test pay_fails_into_fund_while_paused() fail {
  run_spend(
    tusdm,
    fund_terms(0, 0),
    Pay,
    fund_pay_tx(tusdm, 750_000) |> with_settings(True),
  )
}

fn fund_complete_tx(grow: Int) -> Transaction {
  let d = fund_terms(2, 500_000)
  Transaction {
    ..placeholder,
    inputs: [
      lease_input(tusdm, d),
      Input {
        output_reference: fund_ref,
        output: fund_state(tusdm, 10_000_000),
      },
    ],
    outputs: [fund_state(tusdm, 10_000_000 + grow)],
    mint: from_asset(policy, lease_name, -1),
    extra_signatories: [resident_vkh, operator],
  }
    |> with_settings(False)
}

test complete_succeeds_growing_fund_state_by_escrow() {
  run_spend(tusdm, fund_terms(2, 500_000), Complete, fund_complete_tx(500_000))
}

test complete_fails_growing_fund_state_short() fail {
  run_spend(tusdm, fund_terms(2, 500_000), Complete, fund_complete_tx(499_999))
}

test complete_fails_without_consuming_fund_state() fail {
  let tx = fund_complete_tx(500_000)
  expect [lease_in, _] = tx.inputs
  run_spend(
    tusdm,
    fund_terms(2, 500_000),
    Complete,
    Transaction { ..tx, inputs: [lease_in] },
  )
}

// Open financed by the fund (Deploy, spec/fund.md): 6 leaves the fund state
// and reaches the seller in the same transaction.
fn financed_open(state_after: Int, to_seller: Int) -> Transaction {
  financed_open_with(state_after, to_seller, [Pair(policy, 6_000_000)])
}

fn financed_open_with(
  state_after: Int,
  to_seller: Int,
  positions: Pairs<ByteArray, Int>,
) -> Transaction {
  let d = LeaseDatum {
    ..terms(0, 0),
    treasury: fund_addr,
    principal: 6_000_000,
  }
  let tx = open_tx(d)
  Transaction {
    ..tx,
    inputs: [
      Input { output_reference: fund_ref, output: fund_state(ada, 10_000_000) },
      ..tx.inputs
    ],
    outputs: [
      {
        let raw: Data = FundDatum { shares: 10_000_000, positions }
        Output { ..fund_state(ada, state_after), datum: InlineDatum(raw) }
      },
      key_output(d.seller, from_lovelace(to_seller)),
      ..tx.outputs
    ],
  }
}

test open_financed_by_the_fund_succeeds() {
  run_mint(ada, Open, financed_open(4_000_000, 6_000_000))
}

test open_financed_fails_when_the_fund_pays_less() fail {
  run_mint(ada, Open, financed_open(4_000_001, 6_000_000))
}

test open_financed_fails_when_the_seller_gets_less() fail {
  run_mint(ada, Open, financed_open(4_000_000, 5_999_999))
}

test open_with_principal_fails_without_the_fund() fail {
  run_mint(
    ada,
    Open,
    open_tx(LeaseDatum { ..terms(0, 0), principal: 6_000_000 }),
  )
}

test open_fails_with_negative_principal() fail {
  run_mint(ada, Open, open_tx(LeaseDatum { ..terms(0, 0), principal: -1 }))
}

// A withdraw that happens to hand out `principal` is not a Deploy: the fund
// records no position for this lease (verifier advisory A4).
test open_financed_fails_without_its_position_in_the_fund() fail {
  run_mint(ada, Open, financed_open_with(4_000_000, 6_000_000, []))
}

// A script seller could be the fund state itself (verifier advisory A2).
test open_financed_fails_with_a_script_seller() fail {
  let tx = financed_open(4_000_000, 6_000_000)
  expect [state, _, opened] = tx.outputs
  expect InlineDatum(raw) = opened.datum
  expect d: LeaseDatum = raw
  let moved: Data = LeaseDatum { ..d, seller: fund_addr }
  run_mint(
    ada,
    Open,
    Transaction {
      ..tx,
      outputs: [
        state,
        key_output(fund_addr, from_lovelace(6_000_000)),
        Output { ..opened, datum: InlineDatum(moved) },
      ],
    },
  )
}
