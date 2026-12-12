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
| Lease | Sends rent (each `Pay`) and the escrow (`Complete`) to the fund address. |
| Anyone | May harvest: merge rent UTxOs into the fund state. |

## Validator

One multi-purpose validator, parameterized by:

```
fund(seed: OutputReference, pay_policy: PolicyId, pay_name: AssetName)
```

Its hash is the policy of the `fund` thread NFT and the `share` token, and the
fund's script address.

```
FundDatum { shares: Int }   -- share tokens outstanding
```

UTxOs at the fund address:
- **State**: holds the `fund` NFT and the pooled payment asset, inline `FundDatum`.
- **Foreign**: rent or escrow sent by leases (inline datum = the lease out-ref).

## Rules

Let `A_in` be the payment asset in all inputs at the fund's payment credential,
`S` the state's `shares`, `m` the net `share` mint, `A_out` the payment asset in
the continuing state output.

| Action | Rule |
|--------|------|
| Open (mint) | `seed` is spent; mint is exactly `+1 fund`; that NFT goes to the fund address with `FundDatum { shares: 0 }` and only lovelace, the NFT and the payment asset. |
| Shares (mint) | An input holding the `fund` NFT is spent (its spend rule fixes `m`). |
| Spend state | Exactly one output holds the NFT, at the same address, with only lovelace + NFT + payment asset, lovelace ≥ input's, no reference script, inline `FundDatum { shares: S + m }`; the policy mints nothing but `share`. Deposit (`m > 0`, `d = A_out − A_in`): if `S == 0` then `1_000_000 ≤ m ≤ d` (minimum first deposit), else `A_in > 0` and `m · A_in ≤ d · S`. Withdraw (`m < 0`, `w = A_in − A_out`): `w · S ≤ −m · A_in`. Harvest (`m == 0`): `A_out ≥ A_in`. |
| Spend foreign | The state UTxO (input holding the `fund` NFT) is spent in the same transaction. |

## Invariants

1. **Fair price.** Shares are minted and burned at `A_in / S`; rounding favors the fund.
2. **Rent is yield.** A harvest adds rent to `A` without minting shares, so each share's value rises.
3. **No leaks.** The pooled asset leaves the state only through a withdraw that burns proportional shares.
4. **Single state.** Exactly one `fund` NFT exists and always stays in the state UTxO.

## Known limits

- No pause gate on the fund.
- Rent is priced only once harvested; off-chain transactions consume every foreign UTxO first (largest first, skipping UTxOs that carry other tokens, at most 20). The validator cannot see unspent UTxOs, so a depositor with custom off-chain code can skip pending rent and buy shares at the pre-rent price, taking part of that rent from existing holders. Loss is bounded by the unharvested rent; harvest promptly.
- The min-ADA in foreign UTxOs is not protected (anyone harvesting may keep it).
- Rent that arrives before the first deposit goes to the first depositor.
