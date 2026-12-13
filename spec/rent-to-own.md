# Rent-to-own protocol (Aire)

## Overview

A **resident** rents a home under a rent-to-own agreement with an **operator**
(the asset manager of a trust/fideicomiso that holds the property). Each
monthly **installment** is split on-chain:

- the **rent share** goes straight to the operator's **treasury**;
- the **equity share** stays locked in the lease UTxO (**escrow**), and the
  protocol mints the same amount of **equity tokens** to the resident.

Equity tokens are the resident's on-chain receipt of progressive ownership
("staircasing"). While the lease is open they are backed 1:1 by the payment
asset in escrow. When the resident reaches the agreed target, the lease is
**completed** (the off-chain trust transfers the property and the escrow goes
to the treasury). If the resident leaves early, they **exit**: they burn their
equity tokens and take the escrow back. If an installment is overdue, the
operator **defaults** the lease and the escrow goes back to the resident.
After Complete and Default the tokens stay with the resident as a receipt of
what was paid; the escrow has left, so they are no longer backed. The landlord
never holds the resident's savings.

An **admin** can pause the protocol through the contracts-library Settings
instance (`pause_protocol`). Pause blocks new payments and completion, but
**never blocks exit or default**: a paused protocol cannot trap a resident's
savings.

> Legal framing: equity tokens represent an economic participation recorded
> against a trust, not direct title to the property. The property itself lives
> off-chain; the operator is a trusted party for the deed transfer.

## Actors

| Actor     | Role |
|-----------|------|
| Operator  | Co-signs the lease, receives rent at the treasury, co-signs completion. |
| Resident  | Co-signs the lease, pays installments (anyone may pay on their behalf), holds equity tokens, may exit. |
| Admin     | Owns the Settings instance and toggles `pause_protocol` (existing contracts-library flow). |

## Assets

All assets of one lease live under a single policy: the hash of the `lease`
validator applied to its parameters. Each lease has its own seed, so its own
policy id and script address.

| Asset | Asset name | Supply | Meaning |
|---|---|---|---|
| Lease thread NFT | `lease` | exactly 1 while the lease is open | Identifies the authentic lease UTxO. |
| Equity token | `equity` | equals `datum.equity` while open | 1 token = 1 base unit of the payment asset paid into escrow; backed by the escrow while the lease is open, a receipt after Complete or Default. |

Payments are in one **payment asset** fixed per lease: tUSDM (stablecoin) on
preprod, or ADA as a fallback (and on the local devnet, which has no tUSDM).
All amounts are in base units of that asset (tUSDM has 6 decimals).

## Validator

### `lease` (multi-purpose: `mint` + `spend`)

Parameters (fixed per lease, never read from datum or redeemer):
- `seed: OutputReference`: UTxO consumed when the lease is opened.
- `pay_policy: PolicyId`, `pay_name: AssetName`: the payment asset. ADA is
  `("", "")`. tUSDM on preprod is policy
  `e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9`, asset name
  `0014df10745553444d` (CIP-68 fungible, label 333; source: `USDM_PREPROD_ASSET`
  in the `@x402/cardano` npm package).
- `settings_policy: PolicyId`, `settings_token_name: AssetName`: the Settings NFT.

Order (the off-chain ABI): `(seed, pay_policy, pay_name, settings_policy, settings_token_name)`.

Datum (inline, on the lease UTxO):

```
LeaseDatum {
  resident: Address,               -- payment credential must be a key; receives equity
  operator: VerificationKeyHash,
  treasury: Address,               -- rent destination: a key address, or the investor fund's script address (spec/fund.md)
  installment: Int,                -- payment-asset units per payment, > 0
  equity_bps: Int,                 -- equity share in basis points, 1..9999
  equity_target: Int,              -- equity (payment-asset units) needed to complete, > 0
  paid: Int,                       -- installments paid so far
  equity: Int,                     -- payment-asset units in escrow == equity tokens minted
  period: Int,                     -- milliseconds between installments, > 0
  due: Int,                        -- POSIX ms by which the next installment is due (grace included), > 0
  seller: Address,                 -- who sells the home; a Deploy pays `principal` here
  principal: Int,                  -- what the fund paid for the home, >= 0 (0: not financed by the fund)
}
```

Derived per payment: `e = installment * equity_bps / 10000` (integer division)
and `rent = installment - e`. Require `e > 0` at open. The off-chain builder
sets `due = open time + period` at `Open`; both parties sign it.

#### `mint` redeemer: `Open | Settle`

| Redeemer | Must hold |
|---|---|
| `Open` | `seed` is spent; exactly `+1 lease` is minted and nothing else; that NFT goes to an output at this script's address holding only lovelace and the NFT (for a non-ADA lease, zero of the payment asset: no savings outside the equity counter), with an inline `LeaseDatum` where `paid == 0`, `equity == 0` and field ranges are valid; `resident` has a key payment credential; the resident key, `operator` and the treasury credential hash are 28 bytes; `resident` (its payment key) and `operator` both sign. If `principal > 0`, the `treasury` is a script and this transaction is the fund's Deploy: the state at `treasury` (holding `(script hash, "fund")`) loses exactly `principal` of the payment asset and its `FundDatum.positions` maps this lease's script hash to `principal`; `seller` is a key address and some output pays it at least `principal` (spec/fund.md). |
| `Settle` | An input from this script holding the `lease` NFT is spent. Amounts are checked by the `spend` handler. |

#### `spend` redeemer: `Pay | Complete | Exit | Default`

Common: the spent input holds the `lease` NFT and an inline `LeaseDatum`.

| Redeemer | Paused? | Must hold |
|---|---|---|
| `Pay` | must be `False` | the validity range has a finite lower bound `< due` (prepaying is allowed; there is no upper bound, so a late payment stays valid until the operator Defaults, see invariant 3); `equity < equity_target`; mint is exactly `+e equity`; exactly one continuing output at this address (same full address) whose value is only lovelace + the `lease` NFT + the payment asset, with payment asset ≥ input's + `e` (and, for non-ADA leases, lovelace ≥ input's, so a payer cannot drain the min-ADA deposit), and inline datum equal to the input datum except `paid + 1`, `equity + e` and `due + period`; `rent` reaches the treasury (see below); outputs at the `resident` address carry ≥ (equity tokens in all inputs) + `e`, so tokens the resident already held cannot stand in for the new ones. |
| `Complete` | must be `False` | `equity ≥ equity_target`; `resident` and `operator` sign; mint is exactly `-1 lease` (equity tokens stay with the resident as a receipt); the escrow's payment asset reaches the treasury (see below). |
| `Exit` | ignored | `resident` signs; mint is exactly `-1 lease` and `-equity equity`; an output at `resident` carries ≥ the escrow's payment asset, tagged with the lease out-ref. |
| `Default` | ignored | the validity range has a finite lower bound `> due` (an installment was missed); `operator` signs; mint is exactly `-1 lease` (equity tokens stay with the resident as a receipt); an output at `resident` carries ≥ the escrow's payment asset, tagged with the lease out-ref. |

**Reaching the treasury** (`amount` = `rent` on Pay, the escrow's payment asset
on Complete):
- *Key treasury*: an output whose address **equals** `treasury` carries ≥
  `amount` of the payment asset **and an inline datum equal to the spent lease
  `OutputReference`** (anti double-satisfaction).
- *Script treasury* (the investor fund): the transaction spends the one input
  at `treasury` holding `(treasury script hash, "fund")` and has one output at
  `treasury` holding it, whose payment asset equals the input's + `amount`
  exactly; nothing is minted or burned under the treasury script's policy
  (share supply does not change). The fund checks the same increase
  (spec/fund.md).

Pause is read from the reference input holding the Settings NFT
(`protocol_settings.read`), as in the gift-card example. `Exit` does not
require that reference input; neither does `Default`.

## Transactions

### Open
| | |
|---|---|
| Inputs | Seed UTxO + funding (min-ADA for the lease UTxO). |
| Mint | `+1 lease`, redeemer `Open`. |
| Outputs | Lease UTxO at the script address: min-ADA + `lease` NFT + initial datum. |
| Signers | resident, operator. |

### Pay
| | |
|---|---|
| Inputs | Lease UTxO (`Pay`), payer's funds. |
| Reference inputs | Settings UTxO. |
| Mint | `+e equity`, redeemer `Settle`. |
| Inputs (fund treasury) | Also the fund state UTxO (any redeemer). |
| Outputs | Continuing lease UTxO (+`e` payment asset, updated datum); key treasury: `rent` to treasury (datum = lease out-ref, padded to min-UTxO by the builder); fund treasury: the fund state grown by `rent`; `e equity` to resident. |
| Validity | `invalid_before` now, which must be before `due`: the off-chain builder refuses once `due` has passed. A late transaction built by hand with an earlier `invalid_before` is still accepted on chain (invariant 3). |

### Complete
| | |
|---|---|
| Inputs | Lease UTxO (`Complete`). |
| Reference inputs | Settings UTxO. |
| Mint | `-1 lease`, redeemer `Settle`. |
| Inputs (fund treasury) | Also the fund state UTxO. |
| Outputs | Key treasury: escrow to treasury (datum = lease out-ref). Fund treasury: the fund state grown by the escrow's payment asset (a token lease's min-ADA returns to the builder). |
| Signers | resident, operator. |

### Exit
| | |
|---|---|
| Inputs | Lease UTxO (`Exit`), resident UTxO holding all `equity` tokens. |
| Mint | `-1 lease`, `-equity equity`, redeemer `Settle`. |
| Outputs | Escrow to resident (datum = lease out-ref). |
| Signers | resident. |

### Default
| | |
|---|---|
| Inputs | Lease UTxO (`Default`). |
| Mint | `-1 lease`, redeemer `Settle`. |
| Outputs | Escrow to resident (datum = lease out-ref). |
| Validity | `invalid_before` a slot after `due`. |
| Signers | operator. |

## Invariants

1. **Uniqueness.** At most one `lease` NFT per policy: `Open` spends `seed`.
2. **Full backing while open.** While open, the lease UTxO holds ≥
   `datum.equity` of the payment asset (plus min-ADA), and the tokens minted
   for it total `datum.equity`. Complete and Default release the escrow and
   leave the tokens with the resident as an unbacked receipt; only Exit burns
   them.
3. **Exact split.** Each `Pay` moves at least `e` of the payment asset into
   escrow and `rent` to the treasury (≥ `rent` to a key treasury, exactly
   `rent` into the fund state), and mints exactly `e` equity tokens. `paid`
   grows by one. Pay needs a validity start before `due` but no validity
   end, so after `due` a late payment is still accepted until the operator
   Defaults: like the legal contract (the landlord *may* declare default),
   the operator decides whether to close the lease or let the resident catch
   up. `due` then moves forward from the missed date, not from the payment
   date, and there is no late fee yet (see Out of scope).
4. **Immutable terms.** `resident`, `operator`, `treasury`, `installment`,
   `equity_bps`, `equity_target`, `period` never change after `Open`; `due`
   only moves forward by `period` on each `Pay`.
5. **Savings are never trapped.** `Exit` is allowed even when paused, needs
   only the resident's signature, and must send the escrow's payment asset to
   the resident's address. `Complete` must send it to the treasury. A
   `Default` (missed installment) also sends it to the resident: a tenant who
   stops paying gets their savings back and the lease closes.
6. **No double satisfaction.** Each key-treasury payment and each escrow
   release is tagged with the lease's out-ref; a fund payment grows the single
   fund state by exactly this lease's amount, so two leases cannot share one
   increase; each lease has its own script, so leases cannot share continuing
   outputs or tokens.
7. **No token dust.** The lease output holds only lovelace, the `lease` NFT
   and the payment asset.
8. **Exact destinations.** Rent and equity go to the full addresses agreed at
   `Open` (stake credential included), so a third-party payer cannot redirect
   staking rewards.

## Known limitations

- The operator is trusted for the off-chain deed transfer and property value.
- `Exit` requires the resident to still hold all equity tokens; transferring
  them forfeits the exit path (secondary market is out of scope).
- `Default` only closes the lease and returns the savings; the physical
  eviction and the property handover happen off-chain.
- Equity tokens survive `Complete` and `Default` as a receipt of what was
  paid, no longer backed by the escrow; only `Exit` burns them.
- One lease payment per transaction per fund, and payments into the same fund
  contend for its single state UTxO.
- For a token-paid lease, `Default` binds only the payment asset to the
  resident; the operator builds the transaction, so the escrow's min-ADA
  deposit is not bound (the off-chain builder returns it to the resident).
- `Exit` stays available after the target is reached, so the resident may
  withdraw instead of completing. Deliberate: savings are never trapped.
- Small installments can leave the rent below min-UTxO; the off-chain builder
  pads it (the check is "at least `rent`").
- After `due`, a late `Pay` and the operator's `Default` race for the same
  lease UTxO: whichever lands first wins. The off-chain builder only offers
  `Default` after `due`; a late payment needs a hand-built transaction.

## Out of scope

- Rent indexation, default penalties, exit penalties.
- **Late fee (next step).** Require a finite validity end on `Pay`. A
  transaction is only valid up to its end, so an end `<= due` proves an
  on-time payment and an end `> due` must add a surcharge (a `late_fee_bps`
  term fixed at `Open`) to the rent paid into the treasury. The resident
  cannot fake an earlier payment: a transaction whose end has passed is no
  longer valid. Changes the lease script, so open leases stay on the old
  rules.
- Restricting equity-token transfers.

## Implementation

- Validator: `on-chain/validators/lease.ak` (Aiken), reusing `protocol_settings`.
- Shared types: `on-chain/lib/aire.ak` (`LeaseDatum`, `equity_share`, the fund thread name).
- Transactions: `off-chain/` (MeshJS): `open`, `pay`, `complete`, `exit`,
  `default`, plus the existing `settings-init` / `pause` / `unpause`.
- Compiled validator: `blueprint/plutus.json`.
