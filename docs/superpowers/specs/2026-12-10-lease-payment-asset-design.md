# Lease: payment asset parameter + review fixes

Status: draft, awaiting approval. Scope: `on-chain/validators/lease.ak`, its tests, `spec/rent-to-own.md`. No off-chain or web work.

## Why

- An obvious question is "why pay rent in a volatile asset in Argentina?". Paying in a stablecoin (tUSDM on preprod) answers it; ADA stays as a fallback.
- `review-contract` findings L1 (stake credential not pinned on rent/equity outputs) and L2 (key-hash length unchecked).
- Both change the datum/parameter shape, so they land before the off-chain is written.

## Goals
- Installments, rent and escrow are denominated in one payment asset, fixed per lease.
- Same validator works for tUSDM and for ADA.
- Rent and equity outputs go to the exact addresses agreed at `Open`.

## Non-goals
- Off-chain transactions, web UI, demo flow (next design).
- Multi-asset payments, price oracles, ADA↔USD conversion.
- Mainnet.

## Anti-goals
- Pause must still never block `Exit`.
- No new trust in the operator or admin.

## Approaches
1. **Validator parameters `pay_policy`, `pay_name`** (chosen). Fixed by the script hash like the other terms; ADA is `("", "")`, which stdlib `quantity_of` already treats as lovelace, so one code path.
2. Datum field. Rejected: the spec keeps trust-critical terms out of datum/redeemer; a parameter makes them immutable by construction.
3. Hardcode tUSDM. Rejected: loses the ADA fallback and the devnet path (Yaci has no tUSDM).

## Design
- Parameters: `(seed, pay_policy, pay_name, settings_policy, settings_token_name)`.
- Datum: `resident: Address`, `treasury: Address`, `operator: VerificationKeyHash`; other fields unchanged. Amounts are in base units of the payment asset (tUSDM has 6 decimals). 1 equity token = 1 base unit in escrow.
- `Open` additionally requires: `resident` payment credential is a `VerificationKey`; every key hash (resident payment, operator, treasury payment credential) is 28 bytes.
- Signatures: resident = its payment key hash; operator unchanged.
- `Pay`:
  - treasury output: `o.address == d.treasury`, payment-asset quantity ≥ rent, inline datum = spent out-ref.
  - resident output: `o.address == d.resident`, holds ≥ `e` equity tokens.
  - continuing output: payment-asset quantity ≥ input + `e`; value holds only lovelace, the `lease` NFT and the payment asset.
- Lease UTxO lovelace is min-ADA only when paying in tUSDM; with ADA it is min-ADA + escrow (current behaviour).
- `Complete` / `Exit` unchanged apart from address-based signer lookup.

## Constraints
- Aiken v1.1.24, stdlib v4 (`Assets`, not `Value`).
- Blueprint names stay `lease.lease.mint` / `lease.lease.spend`; parameter order above becomes the off-chain ABI.

## Left to the builder
- tUSDM preprod policy id and asset name (look up from Moneta / chain), recorded in the spec.
- Test matrix: every existing test runs for ADA; add tUSDM cases for Pay (escrow in tUSDM, clean value with three assets), a rent-to-wrong-stake-credential fail test, a short-hash fail test.
- Spec updates: parameters, datum, invariant 2 wording ("payment asset" instead of lovelace), out-of-scope list (remove stablecoin), the Exit-after-target note from the review.
- Preprod deploy and Yaci devnet testing belong to the off-chain design.
