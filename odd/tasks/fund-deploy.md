# Fund Deploy: capital leaves the fund only under multisig, to a lease's seller

Objective: on-chain Deploy and Settle for the investor fund, with share price = (cash + deployed) / shares.
Branch: `feat/fund-deploy`, stacked on `feat/fund-settings-state-only` (PR #5). Delivery: ask-on-risk. Runners: `aiken check`, `npm test` (off-chain, web), devnet integration.

## Specs

- S1 Deploy "requiera multisig": `threshold` distinct signatures out of the fund's `managers` parameter; `threshold > 0` always.
- S2 Deploy "mande la plata solo a un destino declarado, por ejemplo el lease o la propiedad": only in the same tx as a lease `Open` whose `treasury` is this fund; exactly the lease's `principal` leaves the fund state, and the lease's `seller` receives at least that amount.
- S3 Deploy "registre lo invertido en el estado, para que el precio de la cuotaparte no se desplome cuando sale el capital: precio = (caja + capital invertido) / cuotapartes". Deposits and withdrawals price against cash + deployed.
- S4 Default, option (a) chosen by the user: the property stays at cost in `deployed` until sold; a multisig `Settle` brings the sale proceeds into cash and removes that lease's position; a loss is recognized only then. No mark-down without a sale.
- S5 Complete removes the lease's position and its escrow enters cash.
- S6 Deploy and Settle stop while `pause_protocol` is true.
- S7 Off-chain builders, CLI, devnet integration test, preprod run, web shows cash and invested separately.

Assumption: positions live in the fund datum (`Pairs<lease script hash, principal>`), not as tokens. Same meaning as the "etiqueta por casa" explained to the user; ceiling is datum size (hundreds of houses).

## Tasks

| ID | Specs | Route | Status | Commit |
|----|-------|-------|--------|--------|
| T1 | S1-S6 | inline | done | d422349, 12875fe (review fixes) |
| T2 | S7 off-chain + devnet + web compile | inline | done (devnet 70/70) | 6e5c843, b6478a0 |
| T3 | S7 preprod + web env | inline | preprod done; Vercel env pending (user) | docs/preprod.md |

T1 = spec/fund.md + spec/rent-to-own.md + fund.ak + lease.ak + aire.ak + Aiken tests (RED first). Risk: items 1, 2 (custody of investor funds), 3 (LeaseDatum and fund parameters change; every address changes).

## Log

- L1 (2026-12-12) user: "hagamos un plan para implementar esto: Deberían ir on-chain / Cómo sale la plata del fondo para comprar la casa. ... Hace falta una acción Deploy que: requiera multisig; mande la plata solo a un destino declarado, por ejemplo el lease o la propiedad; registre lo invertido en el estado, para que el precio de la cuotaparte no se desplome cuando sale el capital: precio = (caja + capital invertido) / cuotapartes."
- L2 user chose "a" (Default: at cost until sale, Settle with multisig).
- L3 user: "Se entiende y llevesmolo aca bo". Branch created from PR #5 head (2c43250) because PR #5 is still open.
- L4 T1: 141 Aiken checks green; mutation run (10 guards removed one at a time) each caught by a test. Independent verifier: no blockers, S1-S6 met; advisories A1 (terms from an output without the NFT), A2 (script seller could be the fund state), A3 (duplicate manager counted twice), A4 (withdraw could pose as financing) fixed in 12875fe with regression tests, each confirmed by mutation. A5-A8 documented as known limits in spec/fund.md.
- L5 T2: off-chain `fund-datum.ts` (datum + redeemers shared by fund and lease), FundContract managers/threshold + `settle`, lease Open builds the Deploy, Complete drops the position, CLI `lease-open ... [principal seller]`, `fund-settle`, env FUND_MANAGERS / FUND_THRESHOLD / MANAGER_MNEMONICS. Web reads NEXT_PUBLIC_FUND_MANAGERS / NEXT_PUBLIC_FUND_THRESHOLD and prices at cash + deployed. Old preprod leases (10-field datum) no longer decode: web must move to the new preprod scripts (T3) before merge.
- L6 T3 (2026-12-13): preprod run on new fund `9e327c14…2b34#1` (managers 2 of 3): deposit 20, financed pilot 1 (Deploy 10 tUSDM to seller, value per share stays 1.00), installment, unfinanced pilot 2 opened/paid/completed. Final: cash 11.55 + deployed 10 / 20 shares = 1.0775. Web pilots point at the new seeds. Pending: NEXT_PUBLIC_FUND_SEED, NEXT_PUBLIC_FUND_MANAGERS, NEXT_PUBLIC_FUND_THRESHOLD in Vercel and web/.env.local.
