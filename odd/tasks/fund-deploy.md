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
| T1 | S1-S6 | inline | pending | |
| T2 | S7 off-chain + devnet | inline | pending | |
| T3 | S7 preprod + web | inline | pending | |

T1 = spec/fund.md + spec/rent-to-own.md + fund.ak + lease.ak + aire.ak + Aiken tests (RED first). Risk: items 1, 2 (custody of investor funds), 3 (LeaseDatum and fund parameters change; every address changes).

## Log

- L1 (2026-12-12) user: "hagamos un plan para implementar esto: Deberían ir on-chain / Cómo sale la plata del fondo para comprar la casa. ... Hace falta una acción Deploy que: requiera multisig; mande la plata solo a un destino declarado, por ejemplo el lease o la propiedad; registre lo invertido en el estado, para que el precio de la cuotaparte no se desplome cuando sale el capital: precio = (caja + capital invertido) / cuotapartes."
- L2 user chose "a" (Default: at cost until sale, Settle with multisig).
- L3 user: "Se entiende y llevesmolo aca bo". Branch created from PR #5 head (2c43250) because PR #5 is still open.
