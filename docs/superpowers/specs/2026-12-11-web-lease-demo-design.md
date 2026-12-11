# Web lease demo — design

**Goal:** the judge watches a tenant pay a rent-to-own installment from Lace on
preprod, and sees the rent land in the investor's wallet, in one page.

## Roles (decided 2026-12-11)

- **Tenant (resident):** connects Lace in the browser, pays installments, can
  exit. Signs alone (the validator lets anyone pay; Exit needs only the
  resident).
- **Investor:** the lease `treasury` is the investor's wallet address. The page
  shows rent received at that address. Read-only: no investor signature exists
  in the protocol.
- **Operator:** opens the lease from the CLI (needs operator + resident
  signatures). Opening from the web is out of scope.

## Scope

- One page, `/demo`, in the existing Next.js app (`web/`). Spanish UI copy,
  matching the landing.
- Lease identified by `NEXT_PUBLIC_LEASE_SEED` (`<txhash>#<index>`, as printed
  by `lease-open`).
- Payment asset tUSDM (preprod). Network preprod only.
- Tenant panel: connect Lace, lease status (paid, equity / target, installment),
  "Pagar cuota", "Salir del contrato", Cardanoscan link for each submitted tx,
  human errors (paused, target reached, not the resident's wallet).
- Investor panel: treasury address, tUSDM rent received there from this lease
  (count and sum of rent outputs), refreshed after each payment.
- Landing CTA links to `/demo`.

## Constraints

- The Demeter key never reaches the browser: a Next route handler proxies an
  allow-listed subset of the Blockfrost API, reading `DEMETER_API_KEY` from
  `web/.env.local`.
- Transactions are built with the existing off-chain library (`LeaseContract`,
  package root, browser-safe) and a Mesh `BrowserWallet`. No transaction logic
  is duplicated in `web/`.
- The Settings deployment comes from `off-chain/settings.json`.

## Out of scope

Opening/completing leases from the web, investor fund tokens, mainnet, wallet
choice beyond Lace (any CIP-30 wallet that is installed may work, untested).
