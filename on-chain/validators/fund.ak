use aiken/collection/dict
use aiken/collection/list
use aire.{LeaseDatum, equity_share, fund_name}
use cardano/address.{Address, Script}
use cardano/assets.{AssetName, Assets, PolicyId, add, from_asset, from_lovelace}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}
use helpers.{
  mock_output_reference, test_settings_policy, test_settings_token_name,
  with_settings,
}
use protocol_settings

// Investor fund (spec/fund.md). One multi-purpose validator per fund: its hash
// is the policy of the `fund` thread NFT and the `share` token, and the
// fund's script address.

pub type FundDatum {
  shares: Int,
}

pub type FundMint {
  Open
  Shares
}

const share_name = "share"

/// Smallest first deposit (1 unit of a 6-decimal asset): makes the
/// first-depositor share-inflation attack too expensive to matter.
const min_first_deposit = 1_000_000

fn holds_nft(output: Output, policy_id: PolicyId) -> Bool {
  output.address.payment_credential == Script(policy_id) && assets.quantity_of(
    output.value,
    policy_id,
    fund_name,
  ) == 1
}

/// Only lovelace, the thread NFT and the payment asset (invariant 4).
fn clean_value(
  output: Output,
  policy_id: PolicyId,
  pay_policy: PolicyId,
  pay_name: AssetName,
) -> Bool {
  let nft = from_asset(policy_id, fund_name, 1)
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

fn state_datum(output: Output) -> FundDatum {
  expect InlineDatum(raw) = output.datum
  expect d: FundDatum = raw
  d
}

/// Share pricing for a deposit (`m > 0`) or withdraw (`m < 0`) against the
/// payment asset held by the state UTxO before (`a_in`) and after (`a_out`)
/// the transaction. Only the state is spendable, so no other UTxO can stand
/// in for it; rounding favors the fund (spec/fund.md).
fn fair(shares: Int, m: Int, a_in: Int, a_out: Int) -> Bool {
  if m > 0 {
    let deposit = a_out - a_in
    if shares == 0 {
      m >= min_first_deposit && m <= deposit
    } else {
      a_in > 0 && m * a_in <= deposit * shares
    }
  } else {
    ( a_in - a_out ) * shares <= -m * a_in
  }
}

/// Payment asset that leases spent in this transaction deliver to the fund at
/// `fund_address`: rent on a Pay (equity below target), the whole escrow on a
/// Complete (target reached). The lease validator enforces the same amount
/// from its side; an input that only looks like a lease can only add value.
fn delivered_by_leases(
  tx: Transaction,
  fund_address: Address,
  paid_in: fn(Output) -> Int,
) -> Int {
  list.foldl(
    tx.inputs,
    0,
    fn(i, acc) {
      when i.output.datum is {
        InlineDatum(raw) ->
          if raw is lease: LeaseDatum {
            if lease.treasury == fund_address {
              if lease.equity < lease.equity_target {
                acc + lease.installment - equity_share(lease)
              } else {
                acc + paid_in(i.output)
              }
            } else {
              acc
            }
          } else {
            acc
          }
        _ -> acc
      }
    },
  )
}

validator fund(
  seed: OutputReference,
  pay_policy: PolicyId,
  pay_name: AssetName,
  settings_policy: PolicyId,
  settings_token_name: AssetName,
) {
  mint(rdmr: FundMint, policy_id: PolicyId, tx: Transaction) {
    when rdmr is {
      Open -> {
        expect [out] = list.filter(
          tx.outputs,
          fn(o) { holds_nft(o, policy_id) },
        )
        and {
          list.any(tx.inputs, fn(i) { i.output_reference == seed }),
          minted(tx, policy_id) == [Pair(fund_name, 1)],
          clean_value(out, policy_id, pay_policy, pay_name),
          state_datum(out).shares == 0,
        }
      }
      // The amount is enforced by the spend handler of the state input.
      Shares -> list.any(tx.inputs, fn(i) { holds_nft(i.output, policy_id) })
    }
  }

  spend(
    datum: Option<Data>,
    _rdmr: Data,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(own) = transaction.find_input(tx.inputs, own_ref)
    expect Script(policy_id) = own.output.address.payment_credential
    // Only the state UTxO is spendable. Value sent to the fund address
    // without the NFT stays there for good.
    expect holds_nft(own.output, policy_id)
    expect Some(raw) = datum
    expect d: FundDatum = raw
    let paid_in = fn(o: Output) {
      assets.quantity_of(o.value, pay_policy, pay_name)
    }
    let m = when minted(tx, policy_id) is {
      [] -> 0
      [Pair(name, q)] ->
        if name == share_name {
          q
        } else {
          fail @"the fund policy only mints shares here"
        }
      _ -> fail @"the fund policy only mints shares here"
    }
    expect [out] = list.filter(tx.outputs, fn(o) { holds_nft(o, policy_id) })
    let a_in = paid_in(own.output)
    let a_out = paid_in(out)
    let moves = if m == 0 {
      // Rent or escrow from a lease: shares stay put, no Settings needed.
      let delivered = delivered_by_leases(tx, own.output.address, paid_in)
      delivered > 0 && a_out == a_in + delivered
    } else {
      and {
        !protocol_settings.read(tx, settings_policy, settings_token_name).pause_protocol,
        fair(d.shares, m, a_in, a_out),
      }
    }
    and {
      out.address == own.output.address,
      out.reference_script == None,
      clean_value(out, policy_id, pay_policy, pay_name),
      // In an ADA fund lovelace is the pooled asset and follows the pricing.
      pay_policy == "" || assets.lovelace_of(out.value) >= assets.lovelace_of(
        own.output.value,
      ),
      state_datum(out).shares == d.shares + m,
      moves,
    }
  }

  else(_) {
    fail
  }
}

// --------------------------------- TESTS --------------------------------------

const policy = #"22222222222222222222222222222222222222222222222222222222"

const tusdm_policy = #"33333333333333333333333333333333333333333333333333333333"

const tusdm_name = "tUSDM"

const fund_address: Address = address.from_script(policy)

const state_ref: OutputReference = mock_output_reference(1)

const rent_ref: OutputReference = mock_output_reference(2)

const lease_ref: OutputReference = mock_output_reference(3)

fn state_value(amount: Int) -> Assets {
  from_lovelace(2_000_000)
    |> add(policy, fund_name, 1)
    |> add(tusdm_policy, tusdm_name, amount)
}

fn state_output(shares: Int, amount: Int) -> Output {
  let raw: Data = FundDatum { shares }
  Output {
    address: fund_address,
    value: state_value(amount),
    datum: InlineDatum(raw),
    reference_script: None,
  }
}

// Value sent straight to the fund address, outside the state.
fn rent_output(amount: Int) -> Output {
  let tag: Data = mock_output_reference(9)
  Output {
    address: fund_address,
    value: from_lovelace(1_500_000) |> add(tusdm_policy, tusdm_name, amount),
    datum: InlineDatum(tag),
    reference_script: None,
  }
}

fn state_input(shares: Int, amount: Int) -> Input {
  Input { output_reference: state_ref, output: state_output(shares, amount) }
}

fn rent_input(amount: Int) -> Input {
  Input { output_reference: rent_ref, output: rent_output(amount) }
}

fn share_mint(quantity: Int) -> Assets {
  if quantity == 0 {
    assets.zero
  } else {
    from_asset(policy, share_name, quantity)
  }
}

// A deposit or withdraw carries the Settings reference input (unpaused).
fn fund_tx(
  inputs: List<Input>,
  outputs: List<Output>,
  minted: Int,
) -> Transaction {
  Transaction { ..placeholder, inputs, outputs, mint: share_mint(minted) }
    |> with_settings(False)
}

fn run_state(shares_in: Int, tx: Transaction) -> Bool {
  let raw: Data = FundDatum { shares: shares_in }
  let rdmr: Data = Void
  fund.spend(
    mock_output_reference(0),
    tusdm_policy,
    tusdm_name,
    test_settings_policy,
    test_settings_token_name,
    Some(raw),
    rdmr,
    state_ref,
    tx,
  )
}

fn run_rent(tx: Transaction) -> Bool {
  let tag: Data = mock_output_reference(9)
  let rdmr: Data = Void
  fund.spend(
    mock_output_reference(0),
    tusdm_policy,
    tusdm_name,
    test_settings_policy,
    test_settings_token_name,
    Some(tag),
    rdmr,
    rent_ref,
    tx,
  )
}

fn run_mint(rdmr: FundMint, tx: Transaction) -> Bool {
  fund.mint(
    mock_output_reference(0),
    tusdm_policy,
    tusdm_name,
    test_settings_policy,
    test_settings_token_name,
    rdmr,
    policy,
    tx,
  )
}

fn seed_input() -> Input {
  Input {
    output_reference: mock_output_reference(0),
    output: Output {
      address: address.from_verification_key(
        #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      ),
      value: from_lovelace(10_000_000),
      datum: NoDatum,
      reference_script: None,
    },
  }
}

fn open_tx(out: Output) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [seed_input()],
    outputs: [out],
    mint: from_asset(policy, fund_name, 1),
  }
}

// Open

test open_succeeds() {
  run_mint(Open, open_tx(state_output(0, 0)))
}

test open_fails_without_seed() fail {
  run_mint(Open, Transaction { ..open_tx(state_output(0, 0)), inputs: [] })
}

test open_fails_with_shares_outstanding() fail {
  run_mint(Open, open_tx(state_output(5, 0)))
}

test open_fails_minting_shares_too() fail {
  run_mint(
    Open,
    Transaction {
      ..open_tx(state_output(0, 0)),
      mint: from_asset(policy, fund_name, 1) |> add(policy, share_name, 5),
    },
  )
}

// Shares mint (thin: the state's spend handler fixes the amount)

test shares_mint_succeeds_with_state_spent() {
  run_mint(
    Shares,
    fund_tx(
      [state_input(0, 0)],
      [state_output(10_000_000, 10_000_000)],
      10_000_000,
    ),
  )
}

test shares_mint_fails_without_state() fail {
  run_mint(Shares, fund_tx([rent_input(1)], [], 10_000_000))
}

test shares_mint_fails_with_state_as_reference_input() fail {
  run_mint(
    Shares,
    Transaction {
      ..placeholder,
      reference_inputs: [state_input(0, 0)],
      mint: share_mint(10_000_000),
    },
  )
}

// The mint handler alone would pass this overmint; the state spend, which
// must run because the NFT input is spent, rejects it.
test shares_mint_cannot_slip_overmint_past_state_spend() fail {
  let tx = fund_tx(
    [state_input(0, 0)],
    [state_output(10_000_001, 10_000_000)],
    10_000_001,
  )
  run_mint(Shares, tx) && run_state(0, tx)
}

// Deposit

test deposit_succeeds_first_one_to_one() {
  run_state(
    0,
    fund_tx(
      [state_input(0, 0)],
      [state_output(10_000_000, 10_000_000)],
      10_000_000,
    ),
  )
}

test deposit_fails_first_overmint() fail {
  run_state(
    0,
    fund_tx(
      [state_input(0, 0)],
      [state_output(10_000_001, 10_000_000)],
      10_000_001,
    ),
  )
}

// A_in = 17.5 in the state, S = 10: depositing 17.5 mints at most 10.
test deposit_succeeds_at_current_price() {
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 17_500_000)],
      [state_output(20_000_000, 35_000_000)],
      10_000_000,
    ),
  )
}

test deposit_fails_overmint_at_current_price() fail {
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 17_500_000)],
      [state_output(20_000_001, 35_000_000)],
      10_000_001,
    ),
  )
}

test deposit_fails_into_drained_fund() fail {
  run_state(
    10,
    fund_tx([state_input(10, 0)], [state_output(1_000_010, 1)], 1_000_000),
  )
}

test deposit_fails_datum_out_of_step() fail {
  run_state(
    0,
    fund_tx(
      [state_input(0, 0)],
      [state_output(9_000_000, 10_000_000)],
      10_000_000,
    ),
  )
}

test deposit_fails_first_below_minimum() fail {
  run_state(
    0,
    fund_tx([state_input(0, 0)], [state_output(999_999, 999_999)], 999_999),
  )
}

test deposit_succeeds_first_at_minimum() {
  run_state(
    0,
    fund_tx(
      [state_input(0, 0)],
      [state_output(1_000_000, 1_000_000)],
      1_000_000,
    ),
  )
}

fn deposit_tx(out: Output) -> Transaction {
  fund_tx([state_input(10_000_000, 10_000_000)], [out], 10_000_000)
}

test deposit_fails_draining_lovelace() fail {
  let out = state_output(20_000_000, 20_000_000)
  run_state(
    10_000_000,
    deposit_tx(
      Output { ..out, value: assets.merge(out.value, from_lovelace(-1)) },
    ),
  )
}

test deposit_fails_moving_state_address() fail {
  run_state(
    10_000_000,
    deposit_tx(
      Output {
        ..state_output(20_000_000, 20_000_000),
        address: address.from_script(policy)
          |> address.with_delegation_key(
              #"dddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
            ),
      },
    ),
  )
}

test deposit_fails_with_extra_token_in_state() fail {
  let out = state_output(20_000_000, 20_000_000)
  run_state(
    10_000_000,
    deposit_tx(Output { ..out, value: add(out.value, tusdm_policy, "junk", 1) }),
  )
}

test deposit_fails_attaching_reference_script() fail {
  run_state(
    10_000_000,
    deposit_tx(
      Output {
        ..state_output(20_000_000, 20_000_000),
        reference_script: Some(policy),
      },
    ),
  )
}

test spend_fails_minting_second_nft() fail {
  let tx = deposit_tx(state_output(20_000_000, 20_000_000))
  run_state(
    10_000_000,
    Transaction { ..tx, mint: tx.mint |> add(policy, fund_name, 1) },
  )
}

// Withdraw

test withdraw_succeeds_pro_rata() {
  run_state(
    20_000_000,
    fund_tx(
      [state_input(20_000_000, 35_000_000)],
      [state_output(10_000_000, 17_500_000)],
      -10_000_000,
    ),
  )
}

test withdraw_fails_over_share() fail {
  run_state(
    20_000_000,
    fund_tx(
      [state_input(20_000_000, 35_000_000)],
      [state_output(10_000_000, 17_499_999)],
      -10_000_000,
    ),
  )
}

// In an ADA fund lovelace is the pooled asset: a withdraw lowers it.
test withdraw_succeeds_pro_rata_ada_fund() {
  let raw: Data = FundDatum { shares: 20_000_000 }
  let state = fn(shares: Int, lovelace: Int) {
    let d: Data = FundDatum { shares }
    Output {
      address: fund_address,
      value: from_lovelace(lovelace) |> add(policy, fund_name, 1),
      datum: InlineDatum(d),
      reference_script: None,
    }
  }
  fund.spend(
    mock_output_reference(0),
    "",
    "",
    test_settings_policy,
    test_settings_token_name,
    Some(raw),
    Void,
    state_ref,
    fund_tx(
      [
        Input {
          output_reference: state_ref,
          output: state(20_000_000, 20_000_000),
        },
      ],
      [state(10_000_000, 10_000_000)],
      -10_000_000,
    ),
  )
}

// Pause: deposit and withdraw read Settings

test deposit_fails_while_paused() fail {
  run_state(
    0,
    fund_tx(
      [state_input(0, 0)],
      [state_output(10_000_000, 10_000_000)],
      10_000_000,
    )
      |> with_settings(True),
  )
}

test withdraw_fails_while_paused() fail {
  run_state(
    20_000_000,
    fund_tx(
      [state_input(20_000_000, 35_000_000)],
      [state_output(10_000_000, 17_500_000)],
      -10_000_000,
    )
      |> with_settings(True),
  )
}

test deposit_fails_without_settings_reference() fail {
  run_state(
    0,
    Transaction {
      ..fund_tx(
        [state_input(0, 0)],
        [state_output(10_000_000, 10_000_000)],
        10_000_000,
      ),
      reference_inputs: [],
    },
  )
}

// State increase from a lease (zero share mint)

fn lease_terms(paid: Int, equity: Int) -> LeaseDatum {
  LeaseDatum {
    resident: address.from_verification_key(
      #"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    ),
    operator: #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
    treasury: fund_address,
    // rent = 0.75, equity share = 0.25 per installment
    installment: 1_000_000,
    equity_bps: 2_500,
    equity_target: 500_000,
    paid,
    equity,
    period: 1_000,
    due: 10_000,
  }
}

fn lease_input(d: LeaseDatum) -> Input {
  let raw: Data = d
  Input {
    output_reference: lease_ref,
    output: Output {
      address: address.from_script(
        #"66666666666666666666666666666666666666666666666666666666",
      ),
      value: from_lovelace(2_000_000) |> add(tusdm_policy, tusdm_name, d.equity),
      datum: InlineDatum(raw),
      reference_script: None,
    },
  }
}

// No Settings reference input and no share mint.
fn increase_tx(lease: LeaseDatum, grow: Int) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [lease_input(lease), state_input(10_000_000, 10_000_000)],
    outputs: [state_output(10_000_000, 10_000_000 + grow)],
  }
}

test state_increase_by_rent_succeeds_while_paused_without_settings() {
  run_state(10_000_000, increase_tx(lease_terms(0, 0), 750_000)) && run_state(
    10_000_000,
    increase_tx(lease_terms(0, 0), 750_000) |> with_settings(True),
  )
}

test state_increase_by_escrow_succeeds_on_complete() {
  run_state(10_000_000, increase_tx(lease_terms(2, 500_000), 500_000))
}

test state_increase_fails_short_of_rent() fail {
  run_state(10_000_000, increase_tx(lease_terms(0, 0), 749_999))
}

test state_increase_fails_above_rent() fail {
  run_state(10_000_000, increase_tx(lease_terms(0, 0), 750_001))
}

test state_increase_fails_for_lease_of_another_treasury() fail {
  let other = LeaseDatum {
    ..lease_terms(0, 0),
    treasury: address.from_script(tusdm_policy),
  }
  run_state(10_000_000, increase_tx(other, 750_000))
}

test state_spend_fails_without_lease_input() fail {
  run_state(
    10_000_000,
    Transaction {
      ..placeholder,
      inputs: [state_input(10_000_000, 10_000_000)],
      outputs: [state_output(10_000_000, 10_000_000)],
    },
  )
}

test state_decrease_fails_with_zero_mint() fail {
  run_state(
    10_000_000,
    Transaction {
      ..increase_tx(lease_terms(0, 0), 0),
      outputs: [state_output(10_000_000, 9_999_999)],
    },
  )
}

// UTxOs at the fund address without the NFT cannot be spent

test spend_fails_for_non_nft_utxo_even_with_state() fail {
  run_rent(
    fund_tx(
      [state_input(10_000_000, 10_000_000), rent_input(7_500_000)],
      [state_output(10_000_000, 17_500_000)],
      0,
    ),
  )
}

test spend_fails_for_non_nft_utxo_without_state() fail {
  run_rent(fund_tx([rent_input(7_500_000)], [], 0))
}

// A deposit that also consumes value sent to the fund address fails: that
// second UTxO's own spend fails, so the stale-price path is closed.
test deposit_fails_when_tx_consumes_second_fund_utxo() fail {
  let tx = fund_tx(
    [state_input(10_000_000, 10_000_000), rent_input(7_500_000)],
    [state_output(20_000_000, 27_500_000)],
    10_000_000,
  )
  run_state(10_000_000, tx) && run_rent(tx)
}
