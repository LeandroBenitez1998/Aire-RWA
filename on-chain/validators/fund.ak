use aiken/collection/dict
use aiken/collection/list
use aiken/collection/pairs
use aiken/crypto.{VerificationKeyHash}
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

// Investor fund (spec/fund.md). One multi-purpose validator per fund: its hash
// is the policy of the `fund` thread NFT and the `share` token, and the
// fund's script address.

pub type FundSpend {
  /// Deposit, withdraw, or rent/escrow from leases.
  Flow
  /// Pay a lease's seller from cash; managers sign.
  Deploy
  /// A home of a closed lease was sold: proceeds in, position out; managers sign.
  Settle { lease: ByteArray }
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

/// Share pricing for a deposit (`m > 0`) or withdraw (`m < 0`) that moves the
/// state's cash by `delta`, against the fund value `nav` before it (cash plus
/// deployed capital). Only the state is spendable, so no other UTxO can stand
/// in for it; rounding favors the fund (spec/fund.md).
fn fair(shares: Int, m: Int, nav: Int, delta: Int) -> Bool {
  if m > 0 {
    if shares == 0 {
      m >= min_first_deposit && m <= delta
    } else {
      nav > 0 && m * nav <= delta * shares
    }
  } else {
    -delta * shares <= -m * nav
  }
}

fn deployed(positions: Pairs<ByteArray, Int>) -> Int {
  pairs.foldl(positions, 0, fn(_lease, principal, acc) { acc + principal })
}

/// Payment asset that leases spent in this transaction deliver to the fund at
/// `fund_address`: rent on a Pay (equity below target), the whole escrow on a
/// Complete (target reached), and the positions left once each completed
/// lease's position is closed. The lease validator enforces the same amount
/// from its side; an input that only looks like a lease can only add value.
fn from_leases(
  tx: Transaction,
  fund_address: Address,
  paid_in: fn(Output) -> Int,
  positions: Pairs<ByteArray, Int>,
) -> (Int, Pairs<ByteArray, Int>) {
  list.foldl(
    tx.inputs,
    (0, positions),
    fn(i, acc) {
      let (sum, left) = acc
      when (i.output.address.payment_credential, i.output.datum) is {
        (Script(hash), InlineDatum(raw)) ->
          if raw is lease: LeaseDatum {
            if lease.treasury == fund_address {
              if lease.equity < lease.equity_target {
                (sum + lease.installment - equity_share(lease), left)
              } else {
                (sum + paid_in(i.output), pairs.delete_first(left, hash))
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

/// Leases opened in this transaction with this fund as treasury: an output at
/// a script holding its own `lease` NFT, minted here, and a LeaseDatum.
fn opened_leases(
  tx: Transaction,
  fund_address: Address,
) -> List<(ByteArray, LeaseDatum)> {
  list.filter_map(
    tx.outputs,
    fn(o) {
      when (o.address.payment_credential, o.datum) is {
        (Script(hash), InlineDatum(raw)) ->
          if raw is lease: LeaseDatum {
            if and {
              lease.treasury == fund_address,
              assets.quantity_of(tx.mint, hash, lease_name) == 1,
              assets.quantity_of(o.value, hash, lease_name) == 1,
            } {
              Some((hash, lease))
            } else {
              None
            }
          } else {
            None
          }
        _ -> None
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
  managers: List<VerificationKeyHash>,
  threshold: Int,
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
          state_datum(out) == FundDatum { shares: 0, positions: [] },
        }
      }
      // The amount is enforced by the spend handler of the state input.
      Shares -> list.any(tx.inputs, fn(i) { holds_nft(i.output, policy_id) })
    }
  }

  spend(
    datum: Option<Data>,
    rdmr: FundSpend,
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
    let next = state_datum(out)
    let unpaused = fn() {
      !protocol_settings.read(tx, settings_policy, settings_token_name).pause_protocol
    }
    // `threshold` distinct managers sign; a zero threshold never passes.
    let approved = fn() {
      threshold > 0 && list.count(
        list.unique(managers),
        fn(k) { list.has(tx.extra_signatories, k) },
      ) >= threshold
    }
    let moves = when rdmr is {
      Flow ->
        if m == 0 {
          // Rent or escrow from leases: shares stay put, no Settings needed.
          let (delivered, left) = from_leases(
            tx,
            own.output.address,
            paid_in,
            d.positions,
          )
          and {
            delivered > 0,
            a_out == a_in + delivered,
            next.positions == left,
          }
        } else {
          and {
            unpaused(),
            next.positions == d.positions,
            fair(d.shares, m, a_in + deployed(d.positions), a_out - a_in),
          }
        }
      // Cash pays the seller of a lease opened in this transaction. The fund
      // value is unchanged: cash goes down by what `positions` goes up.
      Deploy -> {
        expect [(lease, terms)] = opened_leases(tx, own.output.address)
        and {
          m == 0,
          approved(),
          unpaused(),
          terms.principal > 0,
          !pairs.has_key(d.positions, lease),
          a_out == a_in - terms.principal,
          // A key seller: no script output (this state, the lease) can stand in.
          when terms.seller.payment_credential is {
            VerificationKey(_) -> True
            Script(_) -> False
          },
          list.any(
            tx.outputs,
            fn(o) { o.address == terms.seller && paid_in(o) >= terms.principal },
          ),
          next.positions == [Pair(lease, terms.principal), ..d.positions],
        }
      }
      // The home is counted at cost until sold: the sale's proceeds enter
      // cash and the position closes. A sale below cost lowers the share
      // price only here (spec/fund.md).
      Settle { lease } -> and {
          m == 0,
          approved(),
          unpaused(),
          pairs.has_key(d.positions, lease),
          a_out >= a_in,
          next.positions == pairs.delete_first(d.positions, lease),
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
      next.shares == d.shares + m,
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

const manager_a = #"d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1"

const manager_b = #"d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2d2"

const manager_c = #"d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3d3"

// 2 of 3.
const managers = [manager_a, manager_b, manager_c]

fn state_value(amount: Int) -> Assets {
  from_lovelace(2_000_000)
    |> add(policy, fund_name, 1)
    |> add(tusdm_policy, tusdm_name, amount)
}

fn state_output(shares: Int, amount: Int) -> Output {
  let raw: Data = FundDatum { shares, positions: [] }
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
  let raw: Data = FundDatum { shares: shares_in, positions: [] }
  fund.spend(
    mock_output_reference(0),
    tusdm_policy,
    tusdm_name,
    test_settings_policy,
    test_settings_token_name,
    managers,
    2,
    Some(raw),
    Flow,
    state_ref,
    tx,
  )
}

fn run_rent(tx: Transaction) -> Bool {
  let tag: Data = mock_output_reference(9)
  fund.spend(
    mock_output_reference(0),
    tusdm_policy,
    tusdm_name,
    test_settings_policy,
    test_settings_token_name,
    managers,
    2,
    Some(tag),
    Flow,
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
    managers,
    2,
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
  let raw: Data = FundDatum { shares: 20_000_000, positions: [] }
  let state = fn(shares: Int, lovelace: Int) {
    let d: Data = FundDatum { shares, positions: [] }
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
    managers,
    2,
    Some(raw),
    Flow,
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
    seller,
    principal: 0,
  }
}

const seller: Address =
  address.from_verification_key(
    #"5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
  )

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

// ------------------------------ Deploy / Settle ------------------------------

// The lease being financed, and the one already holding a position.
const lease_hash = #"66666666666666666666666666666666666666666666666666666666"

const other_hash = #"77777777777777777777777777777777777777777777777777777777"

fn state_at(shares: Int, cash: Int, positions: Pairs<ByteArray, Int>) -> Output {
  let raw: Data = FundDatum { shares, positions }
  Output { ..state_output(shares, cash), datum: InlineDatum(raw) }
}

fn run_with(
  d: FundDatum,
  rdmr: FundSpend,
  threshold: Int,
  tx: Transaction,
) -> Bool {
  let raw: Data = d
  fund.spend(
    mock_output_reference(0),
    tusdm_policy,
    tusdm_name,
    test_settings_policy,
    test_settings_token_name,
    managers,
    threshold,
    Some(raw),
    rdmr,
    state_ref,
    tx,
  )
}

fn deploy_terms(principal: Int) -> LeaseDatum {
  LeaseDatum { ..lease_terms(0, 0), principal }
}

fn opened(d: LeaseDatum) -> Output {
  let raw: Data = d
  Output {
    address: address.from_script(lease_hash),
    value: from_lovelace(2_000_000) |> add(lease_hash, "lease", 1),
    datum: InlineDatum(raw),
    reference_script: None,
  }
}

fn paid_to(to: Address, amount: Int) -> Output {
  Output {
    address: to,
    value: from_lovelace(1_500_000) |> add(tusdm_policy, tusdm_name, amount),
    datum: NoDatum,
    reference_script: None,
  }
}

// 10 cash, 10 shares; 6 goes to the seller of a new lease.
fn deploy_tx(signers: List<ByteArray>) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [state_input(10_000_000, 10_000_000)],
    outputs: [
      state_at(10_000_000, 4_000_000, [Pair(lease_hash, 6_000_000)]),
      opened(deploy_terms(6_000_000)),
      paid_to(seller, 6_000_000),
    ],
    mint: from_asset(lease_hash, "lease", 1),
    extra_signatories: signers,
  }
    |> with_settings(False)
}

fn run_deploy(tx: Transaction) -> Bool {
  run_with(FundDatum { shares: 10_000_000, positions: [] }, Deploy, 2, tx)
}

test deploy_succeeds_with_two_of_three() {
  run_deploy(deploy_tx([manager_a, manager_c]))
}

test deploy_fails_with_one_signature() fail {
  run_deploy(deploy_tx([manager_b]))
}

test deploy_fails_with_the_same_signature_twice() fail {
  run_deploy(deploy_tx([manager_a, manager_a]))
}

test deploy_fails_with_signers_outside_managers() fail {
  run_deploy(
    deploy_tx(
      [
        #"e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1e1",
        #"e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2e2",
      ],
    ),
  )
}

test deploy_fails_with_zero_threshold() fail {
  run_with(
    FundDatum { shares: 10_000_000, positions: [] },
    Deploy,
    0,
    deploy_tx([manager_a, manager_b, manager_c]),
  )
}

test deploy_fails_while_paused() fail {
  run_deploy(deploy_tx([manager_a, manager_b]) |> with_settings(True))
}

test deploy_fails_to_another_address() fail {
  let tx = deploy_tx([manager_a, manager_b])
  expect [state, lease, _] = tx.outputs
  run_deploy(
    Transaction {
      ..tx,
      outputs: [
        state,
        lease,
        paid_to(address.from_verification_key(manager_a), 6_000_000),
      ],
    },
  )
}

test deploy_fails_taking_more_than_principal() fail {
  let tx = deploy_tx([manager_a, manager_b])
  expect [_, lease, pay] = tx.outputs
  run_deploy(
    Transaction {
      ..tx,
      outputs: [
        state_at(10_000_000, 3_999_999, [Pair(lease_hash, 6_000_000)]),
        lease,
        pay,
      ],
    },
  )
}

test deploy_fails_without_a_lease_opened() fail {
  run_deploy(
    Transaction { ..deploy_tx([manager_a, manager_b]), mint: assets.zero },
  )
}

test deploy_fails_for_a_lease_of_another_treasury() fail {
  let tx = deploy_tx([manager_a, manager_b])
  expect [state, _, pay] = tx.outputs
  let elsewhere = LeaseDatum {
    ..deploy_terms(6_000_000),
    treasury: address.from_script(other_hash),
  }
  run_deploy(Transaction { ..tx, outputs: [state, opened(elsewhere), pay] })
}

test deploy_fails_without_recording_the_position() fail {
  let tx = deploy_tx([manager_a, manager_b])
  expect [_, lease, pay] = tx.outputs
  run_deploy(
    Transaction {
      ..tx,
      outputs: [state_at(10_000_000, 4_000_000, []), lease, pay],
    },
  )
}

test deploy_fails_minting_shares() fail {
  let tx = deploy_tx([manager_a, manager_b])
  expect [_, lease, pay] = tx.outputs
  run_deploy(
    Transaction {
      ..tx,
      outputs: [
        state_at(11_000_000, 4_000_000, [Pair(lease_hash, 6_000_000)]),
        lease,
        pay,
      ],
      mint: tx.mint |> add(policy, share_name, 1_000_000),
    },
  )
}

// After a Deploy the fund is worth 4 cash + 6 deployed for 10 shares: one
// share still costs one unit (S3).
fn after_deploy() -> FundDatum {
  FundDatum { shares: 10_000_000, positions: [Pair(lease_hash, 6_000_000)] }
}

fn moved(cash_out: Int, shares_out: Int, m: Int) -> Transaction {
  fund_tx(
    [
      Input {
        output_reference: state_ref,
        output: state_at(10_000_000, 4_000_000, [Pair(lease_hash, 6_000_000)]),
      },
    ],
    [state_at(shares_out, cash_out, [Pair(lease_hash, 6_000_000)])],
    m,
  )
}

test deposit_after_deploy_prices_at_cash_plus_deployed() {
  run_with(after_deploy(), Flow, 2, moved(5_000_000, 11_000_000, 1_000_000))
}

test deposit_after_deploy_fails_at_cash_only_price() fail {
  run_with(after_deploy(), Flow, 2, moved(5_000_000, 12_500_000, 2_500_000))
}

test withdraw_after_deploy_prices_at_cash_plus_deployed() {
  run_with(after_deploy(), Flow, 2, moved(2_000_000, 8_000_000, -2_000_000))
}

test withdraw_after_deploy_fails_above_its_share() fail {
  run_with(after_deploy(), Flow, 2, moved(1_999_999, 8_000_000, -2_000_000))
}

test deposit_fails_dropping_a_position() fail {
  let tx = moved(5_000_000, 11_000_000, 1_000_000)
  run_with(
    after_deploy(),
    Flow,
    2,
    Transaction { ..tx, outputs: [state_at(11_000_000, 5_000_000, [])] },
  )
}

// Complete: the escrow enters cash and the lease's position closes (S5).
fn complete_tx(positions_out: Pairs<ByteArray, Int>) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [
      lease_input(lease_terms(2, 500_000)),
      Input {
        output_reference: state_ref,
        output: state_at(10_000_000, 4_000_000, [Pair(lease_hash, 6_000_000)]),
      },
    ],
    outputs: [state_at(10_000_000, 4_500_000, positions_out)],
  }
}

test complete_closes_the_position() {
  run_with(after_deploy(), Flow, 2, complete_tx([]))
}

test complete_fails_keeping_the_position() fail {
  run_with(after_deploy(), Flow, 2, complete_tx([Pair(lease_hash, 6_000_000)]))
}

test rent_fails_closing_the_position() fail {
  run_with(
    after_deploy(),
    Flow,
    2,
    Transaction {
      ..placeholder,
      inputs: [
        lease_input(lease_terms(0, 0)),
        Input {
          output_reference: state_ref,
          output: state_at(10_000_000, 4_000_000, [Pair(lease_hash, 6_000_000)]),
        },
      ],
      outputs: [state_at(10_000_000, 4_750_000, [])],
    },
  )
}

// Settle: a defaulted home was sold (S4).
fn settle_tx(cash_out: Int, signers: List<ByteArray>) -> Transaction {
  Transaction {
    ..placeholder,
    inputs: [
      Input {
        output_reference: state_ref,
        output: state_at(10_000_000, 4_000_000, [Pair(lease_hash, 6_000_000)]),
      },
    ],
    outputs: [state_at(10_000_000, cash_out, [])],
    extra_signatories: signers,
  }
    |> with_settings(False)
}

test settle_succeeds_with_the_sale_proceeds() {
  run_with(
    after_deploy(),
    Settle(lease_hash),
    2,
    settle_tx(10_500_000, [manager_b, manager_c]),
  )
}

test settle_succeeds_below_cost() {
  run_with(
    after_deploy(),
    Settle(lease_hash),
    2,
    settle_tx(7_000_000, [manager_a, manager_b]),
  )
}

test settle_fails_with_one_signature() fail {
  run_with(
    after_deploy(),
    Settle(lease_hash),
    2,
    settle_tx(10_000_000, [manager_a]),
  )
}

test settle_fails_taking_cash_out() fail {
  run_with(
    after_deploy(),
    Settle(lease_hash),
    2,
    settle_tx(3_999_999, [manager_a, manager_b]),
  )
}

test settle_fails_for_an_unknown_lease() fail {
  run_with(
    after_deploy(),
    Settle(other_hash),
    2,
    settle_tx(10_000_000, [manager_a, manager_b]),
  )
}

test settle_fails_while_paused() fail {
  run_with(
    after_deploy(),
    Settle(lease_hash),
    2,
    settle_tx(10_000_000, [manager_a, manager_b]) |> with_settings(True),
  )
}

// Regressions from the independent review (advisories A1-A3).

// A1: terms come only from the output holding the lease NFT, so a decoy
// output at the same script cannot name the seller.
test deploy_fails_reading_terms_from_an_output_without_the_nft() fail {
  let attacker = address.from_verification_key(manager_c)
  let real = LeaseDatum {
    ..deploy_terms(0),
    treasury: address.from_verification_key(manager_a),
  }
  let decoy_raw: Data = LeaseDatum {
    ..deploy_terms(6_000_000),
    seller: attacker,
  }
  let decoy = Output {
    address: address.from_script(lease_hash),
    value: from_lovelace(2_000_000),
    datum: InlineDatum(decoy_raw),
    reference_script: None,
  }
  run_deploy(
    Transaction {
      ..placeholder,
      inputs: [state_input(10_000_000, 10_000_000)],
      outputs: [
        state_at(10_000_000, 4_000_000, [Pair(lease_hash, 6_000_000)]),
        opened(real),
        decoy,
        paid_to(attacker, 6_000_000),
      ],
      mint: from_asset(lease_hash, "lease", 1),
      extra_signatories: [manager_a, manager_b],
    }
      |> with_settings(False),
  )
}

// A2: a script seller could be the fund state itself, which already holds
// more than the principal.
test deploy_fails_when_the_seller_is_the_fund() fail {
  let tx = deploy_tx([manager_a, manager_b])
  expect [_, _, pay] = tx.outputs
  run_deploy(
    Transaction {
      ..tx,
      outputs: [
        state_at(10_000_000, 6_000_000, [Pair(lease_hash, 4_000_000)]),
        opened(LeaseDatum { ..deploy_terms(4_000_000), seller: fund_address }),
        pay,
      ],
    },
  )
}

// A3: a manager listed twice still counts once.
test deploy_fails_with_a_manager_listed_twice() fail {
  let raw: Data = FundDatum { shares: 10_000_000, positions: [] }
  fund.spend(
    mock_output_reference(0),
    tusdm_policy,
    tusdm_name,
    test_settings_policy,
    test_settings_token_name,
    [manager_a, manager_a, manager_b],
    2,
    Some(raw),
    Deploy,
    state_ref,
    deploy_tx([manager_a]),
  )
}
