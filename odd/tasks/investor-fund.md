# Investor fund (preprod, tUSDM)
Objective: a real on-chain vault so investors earn the lease's rent. Branch `feat/investor-fund`. Delivery: work-unit commits, push/PR by the user. Runners: `aiken check`, `vitest` (off-chain), `node --test` (web).

## Specs
- S1 "Depositar: el inversor pone tUSDM y recibe tokens del fondo según el valor de cada token en ese momento."
- S2 "Rendimiento: cada cuota que paga el inquilino suma renta al fondo, así que cada token pasa a valer más. Es rendimiento real, salido de la cadena, no simulado."
- S3 "Retirar: el inversor quema sus tokens y se lleva su parte proporcional."
- S4 "Cuando el contrato se completa, el escrow del inquilino también va al fondo. Así recupera capital el inversor."
- S5 Simplifications stated in UI/pitch: deposits stay in the fund; new preprod lease with treasury = fund; testnet only, production is CNV-regulated.
- S7 Realistic numbers for crypto investors who want stable USD income: "Al lado de los números, mostrá la referencia: \"rendimiento de referencia: ~12% anual en USD, según la financiación que ofrecen dueños reales\"". Lease D scaled 1:1000 from a USD 40k unit: deposit 40 tUSDM, installment 0.5, equity_bps 2000, target 8 → +1.0%/installment.
- S6 Checkpoint: fund `aiken check` green by 2026-12-12 12:00 ART, else keep the "Próximamente" panel.

## Tasks
- T1 S1-S4: spec/fund.md + on-chain/validators/fund.ak + tests — inline — pending
- T2 S1-S3: off-chain/src/fund.ts + vitest + CLI — inline — pending
- T3 S2,S5: preprod fund + Lease D, docs/preprod.md (needs user wallets) — pending
- T4 S1-S3,S5: web FundPanel in /demo investor role — inline — pending

## Log
- L1 (2026-12-11, user): "pero en ese invertir de a poco quiero que efectivamente se pueda invertir y que la persona que es inversora pueda tener rendimientos sobre la financiacion sobre esa deuda generada"
- L2 (2026-12-11): plan approved (plans/…stateless-lollipop…md). Route: inline (no Writer trigger: units are sequential, each depends on the previous).
- L3 (2026-12-11, user): "si quiero que sea algo realista la verdad como apuntando a inversores de cripto asustados por las noticias y que quieren ingresos estables en un flujo donde el retorno es menor pero constante"
