use aiken/collection/dict
use aiken/collection/list
use cardano/address.{Address, Script}
use cardano/assets.{AssetName, Assets, PolicyId, add, from_asset, from_lovelace}
use cardano/transaction.{
  InlineDatum, Input, NoDatum, Output, OutputReference, Transaction, placeholder,
}
use helpers.{mock_output_reference}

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

const fund_name = "fund"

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

/// Deposit, withdraw or harvest, judged only by value in and out (spec/fund.md).
fn fair(shares: Int, m: Int, a_in: Int, a_out: Int) -> Bool {
  if m > 0 {
    let deposit = a_out - a_in
    if shares == 0 {
      m >= min_first_deposit && m <= deposit
    } else {
      a_in > 0 && m * a_in <= deposit * shares
    }
  } else if m < 0 {
    ( a_in - a_out ) * shares <= -m * a_in
  } else {
    a_out >= a_in
  }
}

validator fund(
  seed: OutputReference,
  pay_policy: PolicyId,
  pay_name: AssetName,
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
    if holds_nft(own.output, policy_id) {
      expect Some(raw) = datum
      expect d: FundDatum = raw
      let paid_in = fn(o: Output) {
        assets.quantity_of(o.value, pay_policy, pay_name)
      }
      // ponytail: counts every input at the fund credential (state + rent);
      // off-chain consumes all foreign UTxOs so the price includes pending rent.
      let a_in = list.foldl(
        tx.inputs,
        0,
        fn(i, acc) {
          if i.output.address.payment_credential == Script(policy_id) {
            acc + paid_in(i.output)
          } else {
            acc
          }
        },
      )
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
      and {
        out.address == own.output.address,
        out.reference_script == None,
        clean_value(out, policy_id, pay_policy, pay_name),
        assets.lovelace_of(out.value) >= assets.lovelace_of(own.output.value),
        state_datum(out).shares == d.shares + m,
        fair(d.shares, m, a_in, paid_in(out)),
      }
    } else {
      // Rent or escrow sent by a lease: only movable together with the state.
      list.any(tx.inputs, fn(i) { holds_nft(i.output, policy_id) })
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

fn fund_tx(
  inputs: List<Input>,
  outputs: List<Output>,
  minted: Int,
) -> Transaction {
  Transaction { ..placeholder, inputs, outputs, mint: share_mint(minted) }
}

fn run_state(shares_in: Int, tx: Transaction) -> Bool {
  let raw: Data = FundDatum { shares: shares_in }
  let rdmr: Data = Void
  fund.spend(
    mock_output_reference(0),
    tusdm_policy,
    tusdm_name,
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

// Shares mint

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

// A_in = 17.5 (10 pooled + 7.5 rent), S = 10: depositing 17.5 mints at most 10.
test deposit_succeeds_at_current_price() {
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 10_000_000), rent_input(7_500_000)],
      [state_output(20_000_000, 35_000_000)],
      10_000_000,
    ),
  )
}

test deposit_fails_overmint_at_current_price() fail {
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 10_000_000), rent_input(7_500_000)],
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

// Harvest

test harvest_succeeds_merging_rent() {
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 10_000_000), rent_input(7_500_000)],
      [state_output(10_000_000, 17_500_000)],
      0,
    ),
  )
}

test harvest_fails_leaking_rent() fail {
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 10_000_000), rent_input(7_500_000)],
      [state_output(10_000_000, 17_499_999)],
      0,
    ),
  )
}

test harvest_fails_draining_lovelace() fail {
  let out = state_output(10_000_000, 10_000_000)
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 10_000_000)],
      [Output { ..out, value: assets.merge(out.value, from_lovelace(-1)) }],
      0,
    ),
  )
}

test harvest_fails_moving_state_address() fail {
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 10_000_000)],
      [
        Output {
          ..state_output(10_000_000, 10_000_000),
          address: address.from_script(policy)
            |> address.with_delegation_key(
                #"dddddddddddddddddddddddddddddddddddddddddddddddddddddddd",
              ),
        },
      ],
      0,
    ),
  )
}

test harvest_fails_with_extra_token_in_state() fail {
  let out = state_output(10_000_000, 10_000_000)
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 10_000_000)],
      [Output { ..out, value: add(out.value, tusdm_policy, "junk", 1) }],
      0,
    ),
  )
}

// Security review fixes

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

test harvest_fails_attaching_reference_script() fail {
  run_state(
    10_000_000,
    fund_tx(
      [state_input(10_000_000, 10_000_000)],
      [
        Output {
          ..state_output(10_000_000, 10_000_000),
          reference_script: Some(policy),
        },
      ],
      0,
    ),
  )
}

test spend_fails_minting_second_nft() fail {
  run_state(
    10_000_000,
    Transaction {
      ..fund_tx(
        [state_input(10_000_000, 10_000_000)],
        [state_output(10_000_000, 10_000_000)],
        0,
      ),
      mint: from_asset(policy, fund_name, 1),
    },
  )
}

// Foreign UTxOs (rent)

test rent_spend_succeeds_with_state() {
  run_rent(
    fund_tx(
      [state_input(10_000_000, 10_000_000), rent_input(7_500_000)],
      [state_output(10_000_000, 17_500_000)],
      0,
    ),
  )
}

test rent_spend_fails_without_state() fail {
  run_rent(fund_tx([rent_input(7_500_000)], [], 0))
}
