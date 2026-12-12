# Aire — rent-to-own on Cardano

People with steady income who cannot get a mortgage (freelancers and
developers paid in USD or crypto are invisible to banks) rent a home and turn
part of every installment into savings they can never lose. Aire splits each
installment on chain: **rent** goes to the owner's treasury, the **equity
share** stays locked in an escrow the operator cannot touch, and the resident
receives equity tokens that count every unit saved. Installments are paid in a
stablecoin (tUSDM on preprod), so savings do not melt with inflation.

**One installment, two outcomes:**

- The resident reaches the equity target → **Complete**: the escrow goes to
  the treasury as the down payment, and the deed transfer happens off chain.
- The resident leaves early → **Exit**: the escrow goes back to the resident.
  Exit works even while the protocol is paused, so savings are never trapped.

## What was built during the hackathon

The project starts from the [cardano-init](https://github.com/input-output-hk/cardano-init)
scaffold. Its **gift card** example (`on-chain/validators/giftcard.ak`,
`spec/giftcard.md`, `off-chain/src/contract.ts`) is generated code, kept only
because the scaffold's tests and the Settings tooling use it. **Everything
below is new work:**

| Part | Files |
|---|---|
| Lease validator (mint + spend), 39 Aiken tests | [`on-chain/validators/lease.ak`](on-chain/validators/lease.ak) |
| Protocol specification | [`spec/rent-to-own.md`](spec/rent-to-own.md) |
| Off-chain transactions (open, pay, complete, exit) and CLI | [`off-chain/src/lease.ts`](off-chain/src/lease.ts), [`off-chain/src/cli.ts`](off-chain/src/cli.ts) |
| Devnet end-to-end scenario | [`off-chain/src/lease.integration.test.ts`](off-chain/src/lease.integration.test.ts) |
| Web demo: the resident pays an installment from a CIP-30 wallet | [`web/`](web/) |
| Preprod runs with transaction evidence | [`docs/preprod.md`](docs/preprod.md) |

## Team

- Leandro Benitez — product, on-chain and off-chain

## Preprod deployment

Run on 2026-12-11 against the current validator, with operator, resident and
treasury in three different wallets. A third lease shows the pause: a payment
is rejected while paused and the resident still exits with their savings. Full table with every transaction:
[`docs/preprod.md`](docs/preprod.md).

| | Lease A (open → pay → pay → complete) | Lease B (open → pay → exit) |
|---|---|---|
| Policy ID | `db3513fc8396aa9abf1dd20c036905a354eec2f4c772dfbf3119090a` | `8dea3cf0e54b17d1ea5ee361b2131a3027af4fbd27bd52cf40636162` |
| Escrow script address | `addr_test1wrdn2yluswt24x4lrhfqcqmfqk34fmkz7nrh9halxyvsjzspmy8d0` | `addr_test1wzx7508su4930502tm3krvsnrgcz0t60h5nm65k0gp3kzcsnsmsz5` |
| Last transaction | [Complete: escrow to treasury](https://preprod.cardanoscan.io/transaction/d2b2ba699c9c4b059610e7157529660097ff0897d53b031eccc3a7536a6f714f) | [Exit: escrow to resident](https://preprod.cardanoscan.io/transaction/1aefc9b29600f6a34e2ad392bc04793e41dba9b85913a8fd25c43e292dd3f16f) |

Each lease is its own script: the validator is parameterized by a seed UTxO,
so every lease has a distinct policy ID and escrow address. Payment asset:
tUSDM (`e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9`, asset
`0014df10745553444d`).

## What the validator enforces

- **Exact split.** Each payment sends at least `rent` to the treasury address
  and at least the equity share into the escrow, and mints exactly that many
  equity tokens to the resident's address.
- **Fixed destinations.** Complete must send the escrow to the treasury; Exit
  must send it to the resident. Every treasury and escrow output carries the
  lease's out-ref as an inline datum, so one output cannot satisfy two leases.
- **Savings are never trapped.** The pause flag (a contracts-library Settings
  instance, read as a reference input) blocks Pay and Complete, never Exit.
- **Immutable terms.** Resident, operator, treasury, installment, equity share
  and target are fixed at Open; each payment only advances `paid` and `equity`.
- **One lease, one thread.** Open spends the seed UTxO and mints exactly one
  `lease` NFT; the escrow holds only lovelace, that NFT and the payment asset.

**What the resident owns on chain:** while the lease is open, a claim on the
escrow that only their signature can release (Exit). After Complete, the
equity tokens remain in their wallet as the record of the down payment the
treasury received.

**Known limitations:** the deed transfer and the property value are off chain
and rely on the operator. There is no late-payment, default or eviction logic
on chain. Exit requires the resident to hold all equity tokens. The
contracts-library is pre-release and not audited.

## Business model (hypothesis, under validation)

- **Who pays:** the resident pays one monthly installment in a stablecoin.
- **Where it goes:** the rent share pays the owner or investor who provides the
  property; the equity share is the resident's savings.
- **What Aire keeps:** an operator fee on each installment and a closing fee
  at Complete, for originating the lease, screening residents and running the
  deed transfer.
- **Why it is a business:** owners get a tenant who is also a committed buyer,
  and residents who banks cannot score get a path to ownership. The fee levels
  are being tested in customer interviews.

## Quick start

Requirements: [just](https://just.systems), [Aiken](https://aiken-lang.org)
v1.1.24, Node.js 22.

```bash
just build    # Build the validators (writes blueprint/plutus.json) and the off-chain library
just test     # Aiken tests, off-chain tests, then the devnet integration test
```

The devnet tests need [Yaci DevKit](https://devkit.yaci.xyz) running
(`just -f devnet/Justfile dev`). Without a devnet they are skipped, so a green
`just test` alone does not prove the end-to-end run. With
`CARDANO_INIT_REQUIRE_DEVNET=1` the devnet smoke test fails instead of
skipping; the lease scenario runs whenever `INDEXER_URL` is set.

### Web demo (one command)

```bash
just -f web/Justfile dev    # http://localhost:3000, the payment flow is on /demo
```

### Lease from the command line

```bash
just -f off-chain/Justfile lease-open <resident-addr> <treasury-addr> <installment> <equity-bps> <target> [period-ms]
just -f off-chain/Justfile lease-pay <seed>
just -f off-chain/Justfile lease-status <seed>
just -f off-chain/Justfile lease-complete <seed>
just -f off-chain/Justfile lease-exit <seed>
just -f off-chain/Justfile lease-default <seed>
```

Amounts are base units of the payment asset (millionths of a tUSDM, or
lovelace). `lease-open` prints the seed (`txhash#index`) that names the lease.
`period-ms` is the time between installments (default 30 days); once an
installment is overdue the operator can `lease-default`, which closes the lease
and returns the savings to the resident.
tUSDM for preprod comes from the faucet at tusdm.moneta.global.

## Configuration

Secrets go in gitignored files: `off-chain/.env.local` and `web/.env.local`.
The root `.env` is the scaffold's shared connection file and is committed, so
never put keys there.

| Variable | Where | Purpose |
|---|---|---|
| `CARDANO_NETWORK` | `off-chain/.env.local` | `preprod` for the deployment above (the scaffold default is `preview`). |
| `DEMETER_API_KEY` | `off-chain/.env.local`, `web/.env.local` | Blockfrost-compatible API for public networks. |
| `MNEMONIC` | `off-chain/.env.local` | Operator wallet; signs Open and Complete and pays fees. |
| `RESIDENT_MNEMONIC` | `off-chain/.env.local` | Resident wallet; co-signs Open and Complete, signs Exit. |
| `PAY_ASSET` | environment | `tusdm` (default off a devnet) or `ada`. |
| `NEXT_PUBLIC_LEASE_SEED` | `web/.env.local` | Seed of the lease the web demo pays into. |
| `INDEXER_URL` | root `.env` | Written by `just -f devnet/Justfile dev`; when set, everything targets the local devnet. |

## Repository layout

```
on-chain/    Aiken validators (lease.ak is the protocol; giftcard.ak is the scaffold example)
off-chain/   MeshJS transactions, CLI and tests
web/         Next.js demo with wallet connection
devnet/      Yaci DevKit local chain
spec/        Protocol specification
docs/        Preprod evidence and design notes
blueprint/   CIP-57 blueprint, written by the on-chain build
```
