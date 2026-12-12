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
| Lease | On each `Pay` and on `Complete`, spends the fund state and grows it by the rent or the whole escrow, in the same transaction. |
| Admin | Owns the contracts-library Settings instance; `pause_protocol` stops deposits and withdrawals. |

## Validator

One multi-purpose validator, parameterized by:

```
fund(seed: OutputReference, pay_policy: PolicyId, pay_name: AssetName,
     settings_policy: PolicyId, settings_token_name: AssetName)
```

Its hash is the policy of the `fund` thread NFT and the `share` token, and the
fund's script address. `settings_policy` / `settings_token_name` name the
Settings NFT read through `protocol_settings.read`, as in the lease.

```
FundDatum { shares: Int }   -- share tokens outstanding
```

The **state** is the one UTxO at the fund address that holds the `fund` NFT,
with an inline `FundDatum`. The pooled payment asset lives only there. Any other
UTxO at the fund address cannot be spent: value sent there directly is stuck.

## Rules

Let `A_in` be the payment asset in the state input, `A_out` in the continuing
state output, `S` the state's `shares`, `m` the net `share` mint.

| Action | Paused? | Rule |
|--------|---------|------|
| Open (mint) | ignored | `seed` is spent; mint is exactly `+1 fund`; that NFT goes to the fund address with `FundDatum { shares: 0 }` and only lovelace, the NFT and the payment asset. |
| Shares (mint) | — | An input holding the `fund` NFT is spent; the state's spend rule fixes `m`, so a bad amount fails there. |
| Spend state, common | — | Exactly one output holds the NFT, at the same address, with only lovelace + NFT + payment asset, no reference script, inline `FundDatum { shares: S + m }`; the policy mints nothing but `share`. In a non-ADA fund the state's lovelace never falls; in an ADA fund lovelace is the pooled asset and moves only by the rules below. |
| Deposit (`m > 0`) | must be `False` | `d = A_out − A_in`. If `S == 0`: `1_000_000 ≤ m ≤ d` (minimum first deposit), else `A_in > 0` and `m · A_in ≤ d · S`. |
| Withdraw (`m < 0`) | must be `False` | `(A_in − A_out) · S ≤ −m · A_in`. |
| Lease increase (`m == 0`) | ignored, no Settings input needed | `A_out = A_in + L` with `L > 0`, where `L` sums, over inputs whose inline datum is a `LeaseDatum` with `treasury` equal to the fund address, `installment − e` if `equity < equity_target` (Pay) else that input's payment asset (Complete). |
| Spend any other UTxO at the fund address | — | Fails. |

The lease validator checks the same increase from its side: when its
`treasury` payment credential is a script, Pay and Complete spend the UTxO at
`treasury` holding `(script hash, "fund")` and recreate it at the same address
grown by exactly the rent or the escrow, with no mint under the fund policy
(spec/rent-to-own.md). One lease payment per transaction per fund.

## Invariants

1. **Fair price.** Shares are minted and burned at `A_in / S` of the state alone; rounding favors the fund.
2. **No stale price.** Only the state is spendable, and leases grow it in the same transaction as each payment. No value at the fund address sits outside the price.
3. **Rent is yield.** A lease increase adds rent or escrow to `A` without minting shares, so it accrues to whoever already holds shares.
4. **No leaks.** The pooled asset leaves the state only through a withdraw that burns proportional shares; a zero-mint spend can only grow it.
5. **Single state.** Exactly one `fund` NFT exists and always stays in the state UTxO.
6. **Pause.** Deposits and withdrawals stop while `pause_protocol` is true; lease increases do not read Settings.

## Known limits

- Value sent to the fund address without spending the state NFT is stuck; nobody can spend it.
- Payment asset already in the state before the first deposit (for example the min-ADA of an ADA fund) is priced into the first deposit and so belongs to the first depositor. Rent that arrives once shares exist is yield for the holders.
- A lease paid in a different asset than the fund cannot pay into it (both sides check their own asset, the amounts differ, the transaction fails).
- For a token-paid lease, Complete moves only the payment asset into the state; the escrow's min-ADA returns to the transaction builder.
- Payments contend for the one state UTxO: one lease payment per block per fund.
- Deposits stay in the vault on testnet; in production they would finance the property purchase off-chain, and the instrument would be regulated (CNV).
