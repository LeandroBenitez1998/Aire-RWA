# Investor fund

A pooled vault that lets many investors finance Aire leases and share their rent.
It is the "future fund" `treasury` foreseen in [rent-to-own.md](rent-to-own.md):
a lease opened with the fund's script address as `treasury` sends every rent
payment and, on completion, the escrow into the fund.

> Testnet demo. Deposits stay in the vault; in production they would finance the
> property purchase off-chain, and the instrument would be regulated (CNV).

## Actors

| Actor | Role |
|-------|------|
| Investor | Deposits the payment asset and receives `share` tokens; burns shares to withdraw. |
| Managers | `threshold` of the fund's `managers` keys sign every Deploy (cash pays a home's seller) and every Settle (a defaulted home was sold). |
| Lease | On each `Pay` and on `Complete`, spends the fund state and grows it by the rent or the whole escrow, in the same transaction. |
| Admin | Owns the contracts-library Settings instance; `pause_protocol` stops deposits and withdrawals. |

## Validator

One multi-purpose validator, parameterized by:

```
fund(seed: OutputReference, pay_policy: PolicyId, pay_name: AssetName,
     settings_policy: PolicyId, settings_token_name: AssetName,
     managers: List<VerificationKeyHash>, threshold: Int)
```

Its hash is the policy of the `fund` thread NFT and the `share` token, and the
fund's script address. `settings_policy` / `settings_token_name` name the
Settings NFT read through `protocol_settings.read`, as in the lease.

```
FundDatum {
  shares: Int,                       -- share tokens outstanding
  positions: Pairs<ByteArray, Int>,  -- lease script hash -> principal paid for its home
}
FundSpend = Flow | Deploy | Settle { lease: ByteArray }   -- spend redeemer of the state
```

`D` = the sum of `positions`: capital deployed into homes, counted **at cost**
until the home is sold. The fund is worth `A + D`; a share is worth `(A + D) / S`.

The **state** is the one UTxO at the fund address that holds the `fund` NFT,
with an inline `FundDatum`. The pooled payment asset lives only there. Any other
UTxO at the fund address cannot be spent: value sent there directly is stuck.

## Rules

Let `A_in` be the payment asset in the state input, `A_out` in the continuing
state output, `S` the state's `shares`, `P` its `positions`, `D` their sum,
`m` the net `share` mint. "Managers sign" means at least `threshold` distinct
keys of `managers` are in `extra_signatories` (a key listed twice counts once), and `threshold > 0`.

| Action | Paused? | Rule |
|--------|---------|------|
| Open (mint) | ignored | `seed` is spent; mint is exactly `+1 fund`; that NFT goes to the fund address with `FundDatum { shares: 0, positions: [] }` and only lovelace, the NFT and the payment asset. |
| Shares (mint) | — | An input holding the `fund` NFT is spent; the state's spend rule fixes `m`, so a bad amount fails there. |
| Spend state, common | — | Exactly one output holds the NFT, at the same address, with only lovelace + NFT + payment asset, no reference script, inline `FundDatum { shares: S + m, .. }`; the policy mints nothing but `share`. In a non-ADA fund the state's lovelace never falls; in an ADA fund lovelace is the pooled asset and moves only by the rules below. |
| Deposit (`Flow`, `m > 0`) | must be `False` | `d = A_out − A_in`, positions unchanged. If `S == 0`: `1_000_000 ≤ m ≤ d` (minimum first deposit), else `A_in + D > 0` and `m · (A_in + D) ≤ d · S`. |
| Withdraw (`Flow`, `m < 0`) | must be `False` | Positions unchanged; `(A_in − A_out) · S ≤ −m · (A_in + D)`. Only cash can leave: a withdraw larger than `A_in` cannot be built. |
| Lease increase (`Flow`, `m == 0`) | ignored, no Settings input needed | `A_out = A_in + L` with `L > 0`, where `L` sums, over inputs whose inline datum is a `LeaseDatum` with `treasury` equal to the fund address, `installment − e` if `equity < equity_target` (Pay) else that input's payment asset (Complete). Each completing lease's position (keyed by its script hash) is removed; the others stay. |
| Deploy (`m == 0`) | must be `False` | Managers sign. Exactly one output carries a `LeaseDatum` with `treasury` equal to the fund address and holds, at its own script, that script's `lease` NFT minted in this transaction (a lease being opened). Its `principal > 0` and has no position yet; its `seller` is a key address; `A_out = A_in − principal`; some output pays at least `principal` to `seller`; `positions` gains `(lease hash, principal)`. The fund value `A + D` does not change. |
| Settle `{ lease }` (`m == 0`) | must be `False` | Managers sign. `lease` has a position; `A_out ≥ A_in` (the sale's proceeds enter cash, possibly less than cost); that position is removed. A sale below cost lowers the share price here and only here. |
| Spend any other UTxO at the fund address | — | Fails. |

The lease validator checks the same increase from its side: when its
`treasury` payment credential is a script, Pay and Complete spend the UTxO at
`treasury` holding `(script hash, "fund")` and recreate it at the same address
grown by exactly the rent or the escrow, with no mint under the fund policy
(spec/rent-to-own.md). One lease payment per transaction per fund.

A lease opened with `principal > 0` checks the Deploy from its side: its
`treasury` is a script, the state at `treasury` loses exactly `principal` and
records it as this lease's position, `seller` is a key address, and `seller`
receives at least `principal`. So a withdraw that happens to hand out the same
amount cannot pass as financing.

## Invariants

1. **Fair price.** Shares are minted and burned at `(A_in + D) / S` of the state alone; rounding favors the fund.
2. **No stale price.** Only the state is spendable, and leases grow it in the same transaction as each payment. No value at the fund address sits outside the price.
3. **Rent is yield.** A lease increase adds rent or escrow to `A` without minting shares, so it accrues to whoever already holds shares.
4. **No leaks.** The pooled asset leaves the state only through a withdraw that burns proportional shares or a Deploy (invariant 7); any other zero-mint spend can only grow it.
5. **Single state.** Exactly one `fund` NFT exists and always stays in the state UTxO.
6. **Pause.** Deposits, withdrawals, Deploy and Settle stop while `pause_protocol` is true; lease increases do not read Settings.
7. **Capital leaves only to a home.** Cash leaves the state only through a withdraw that burns shares, or a Deploy that managers sign, paying the seller of a lease opened in the same transaction.
8. **Deploy keeps the price.** Deploy moves value from cash to positions; `A + D` and `S` are unchanged.
9. **At cost until sold.** A position keeps its principal until its lease completes (the escrow enters cash) or managers Settle the sale of the home. There is no mark-down without a sale.

## Known limits

- Value sent to the fund address without spending the state NFT is stuck; nobody can spend it.
- Payment asset already in the state before the first deposit (for example the min-ADA of an ADA fund) is priced into the first deposit and so belongs to the first depositor. Rent that arrives once shares exist is yield for the holders.
- A lease paid in a different asset than the fund cannot pay into it (both sides check their own asset, the amounts differ, the transaction fails).
- For a token-paid lease, Complete moves only the payment asset into the state; the escrow's min-ADA returns to the transaction builder.
- Payments contend for the one state UTxO: one lease payment per block per fund.
- The fund cannot tell an Aire lease from any script that mints its own `lease` NFT with a `LeaseDatum`: managers are trusted to sign only for the genuine lease script (its hash is the blueprint applied to the seed; the off-chain builder derives it).
- Managers are trusted for Settle: they attest the home was sold and for how much. Settle does not check that the lease is closed.
- A completed-equity lease can also leave through Exit (not paused, no operator); if someone then pays its escrow into the fund, Flow closes its position as a Complete would. The fund's value moves exactly as on Complete.
- `managers` and `threshold` are not validated on-chain at Open: the off-chain builder refuses duplicates and a threshold outside 1..len(managers). A threshold above the number of managers would lock Deploy and Settle.
- If every share is burned while positions remain, the next first depositor gets them.
- Complete realizes the gap between the escrow and the principal: if the escrow is below the principal, the share price drops at completion.
- Positions live in the datum: hundreds of homes per fund fit; beyond that, move positions to their own UTxOs.
- Withdrawals are limited by cash; once capital is deployed, investors may have to wait for rent, completions or sales.
- Deposits stay in the vault on testnet; in production they would finance the property purchase off-chain, and the instrument would be regulated (CNV).
