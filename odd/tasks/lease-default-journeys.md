# Lease default + three journeys
Objective: investor, tenant-to-keys and tenant-default journeys, end to end on preprod and in the demo.
Branch: feat/lease-default-journeys (from chore/vercel-deploy-web). Delivery: ask-on-risk. Runners: aiken check, vitest (off-chain), node --test + e2e (web).

## Specs
- S1 "el flujo final del inversor desde que invierte hasta que retira": deposit, rent raises share value, partial withdraw, recorded on preprod and shown in the demo.
- S2 "el inquilino vaya comprando las partes y el alquiler en si y el exit y la entrega de su llave y la finalizacion del contrato": installments split rent/savings, target reached, Complete, key handover (off-chain), lease closed; shown in the demo.
- S3 "Otro caso donde el comprador sale porque dejo de pagar": new on-chain `Default` (user chose "Regla on-chain nueva"): after `due` the operator closes the lease and the escrow returns to the resident; never gated by pause.
- S4 Copy fixes from the screenshot review: "alquiler → inversor" becomes "alquiler → fondo"; drop the "≈42,15% anual" extrapolation.

## Tasks
- T1 S3 inline — lease.ak Default + period/due + tests + spec + blueprint. Status: done (80 checks green).
- T2 S3 inline — off-chain datum, defaultParts, CLI lease-default, vitest. Status: done (734f70b, 51 tests).
- T3 S1-S3 inline — preprod runs, docs/preprod.md. Status: done.
- T4 S1-S4 inline — web Recorridos, completed pilot state, copy fixes, e2e. Status: done (e2e 8/8, unit 23).

## Log
- L1 (2026-12-12) "Quiero hacer el flujo final del inversor desde que invierte hasta que retira. Depsues quiero otro casod e uso, donde el inquilino vaya comrpanod las partes y el alquiler en si y el eit y la entrega de su llave y la finalizacion del contrato. Otro caso donde el comprador sale porque dejo de pagar . o esta ya esta hecho?"
- L2 Decision: impago = "Regla on-chain nueva (Recommended)" (escrow back to the resident).
- L3 T1: Default tests were written together with the implementation (no separate RED run); all 80 aiken checks pass.
