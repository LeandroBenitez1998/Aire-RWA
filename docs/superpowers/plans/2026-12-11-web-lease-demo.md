# Web Lease Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `/demo` page where the tenant pays a lease installment from Lace on preprod and the investor panel shows the rent arriving at the treasury.

**Architecture:** `web/` imports the off-chain library (`file:../off-chain`) and builds transactions with `LeaseContract` and Mesh `BrowserWallet`. Chain reads and submits go through a Next route handler that proxies an allow-list of Blockfrost endpoints to Demeter, so the key stays on the server.

**Tech Stack:** Next.js 16.5 (App Router, read `web/node_modules/next/dist/docs/` first — this version has breaking changes), React 19, Tailwind 4, `@meshsdk/core` 2.0.1, Node built-in test runner.

**Spec:** `docs/superpowers/specs/2026-12-11-web-lease-demo-design.md`

## Global Constraints

- UI copy in Spanish (neutral), code and identifiers in English.
- `DEMETER_API_KEY` only in `web/.env.local` (gitignored), read server-side; never `NEXT_PUBLIC_`.
- Network preprod, payment asset `TUSDM_PREPROD` from the off-chain library.
- `NEXT_PUBLIC_LEASE_SEED` = `<txhash>#<index>`; parse it with the library's `parseSeed`.
- No new dependency beyond `@meshsdk/core` 2.0.1 (same pin as off-chain) and the `file:../off-chain` link.
- Web unit tests: `node --test src/lib/*.test.ts` (Node ≥ 22.18 strips types; import with `.ts` extensions).

## Review Focus

1. Proxy path traversal or off-list endpoints (`../`, `accounts/…`, `POST addresses/…`) → 403, never forwarded.
2. Wallet without collateral → Lace refuses or Mesh throws; the page must show a readable message, not a blank failure.
3. Connected wallet is not the lease's resident → "Salir" shows "Esta wallet no es la del inquilino del contrato" before signing (reuse `requireSigner`).
4. Protocol paused → "Pagar cuota" shows "El protocolo está en pausa" instead of the raw script error.
5. `NEXT_PUBLIC_LEASE_SEED` missing or malformed, or lease already exited → the page renders an explanatory state, not a crash.

---

### Task 1: Chain proxy

**Files:**
- Create: `web/src/lib/chain-proxy.ts`, `web/src/lib/chain-proxy.test.ts`, `web/src/app/api/chain/[...path]/route.ts`
- Modify: `web/package.json` (script `"test": "node --test src/lib/*.test.ts"`), `web/Justfile` (`test` recipe if absent)

**Interfaces:**
- Produces: `isAllowedChainPath(method: string, path: string): boolean`; route `GET|POST /api/chain/<blockfrost path>` forwarding to `https://${DEMETER_API_KEY}.cardano-preprod.blockfrost-m1.demeter.run/api/v0/<path>` with query string and body (POST body is raw CBOR, `Content-Type` passed through).

- [ ] **Step 1: Test** in `chain-proxy.test.ts`:
  - allowed: `GET addresses/addr_test1x/utxos`, `GET addresses/addr_test1x/utxos/<unit>`, `GET txs/<hash>/utxos`, `GET epochs/latest/parameters`, `GET blocks/latest`, `GET scripts/<hash>/cbor`, `POST tx/submit`, `POST utils/txs/evaluate`.
  - rejected: `GET ../secret`, `GET addresses/../accounts`, `GET accounts/stake_test1x`, `POST addresses/x/utxos`, `DELETE tx/submit`, `GET ` (empty).
- [ ] **Step 2: Run** `cd web && npm test` → FAIL (module missing).
- [ ] **Step 3: Implement** `isAllowedChainPath`: reject any segment that is `.`/`..` or not `[A-Za-z0-9_]+`; GET prefixes `addresses`, `txs`, `epochs`, `blocks`, `scripts`, `assets`; POST exactly `tx/submit` or `utils/txs/evaluate`. Route handler returns 403 when not allowed, 500 `{error:"DEMETER_API_KEY not configured"}` when the key is missing, else streams the upstream status and body.
- [ ] **Step 4: Run** `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 5: Commit** `feat(web): allow-listed Blockfrost proxy for the browser`.

### Task 2: Lease client for the browser

**Files:**
- Create: `web/src/lib/lease-client.ts`, `web/src/lib/format.ts`, `web/src/lib/format.test.ts`
- Modify: `web/package.json` (deps `@meshsdk/core` `2.0.1`, `aire-off-chain` → `file:../off-chain`), `web/next.config.ts` only if the build needs it (record a ruling)

**Interfaces:**
- Consumes: `/api/chain` (Task 1); off-chain `LeaseContract`, `TUSDM_PREPROD`, `parseSeed`, `requireSigner`, `settingsRefFor`, `payUnit`.
- Produces:
  - `formatTusdm(base: bigint): string` → `formatTusdm(10_000_000n) === "10,00 tUSDM"`, `formatTusdm(2_500_000n) === "2,50 tUSDM"`, `formatTusdm(0n) === "0,00 tUSDM"`.
  - `friendlyError(err: unknown): string` mapping: message containing `Spend[0] failed` → `"El protocolo está en pausa o el pago no cumple las reglas del contrato."`; `Equity target reached` → `"Ya alcanzaste la meta: el contrato se completa, no se paga más."`; `must sign` → `"Esta wallet no es la del inquilino del contrato."`; `collateral` (case-insensitive) → `"Configurá el colateral en Lace (Configuración → Colateral) y probá de nuevo."`; anything else → the original message.
  - `leaseSeed(): SeedUtxo | null` (null when env missing/invalid).
  - `connectTenant(walletId?: string): Promise<{ wallet: BrowserWallet; lease: LeaseContract; address: string }>` (default the first installed wallet whose id contains `lace`).
  - `readLease(): Promise<LeaseView | null>` with `LeaseView = { paid: bigint; equity: bigint; target: bigint; installment: bigint; treasury: string; resident: string; rentCount: number; rentTotal: bigint }`; rent = tUSDM UTxOs at `treasury` whose inline datum is the out-ref tag (count/sum them).
  - `payInstallment(lease): Promise<string>` and `exitLease(lease, address): Promise<string>` return the tx hash; `exitLease` calls `requireSigner(view.resident, [address], "La wallet del inquilino")` first.
  - Provider: `new BlockfrostProvider(`${location.origin}/api/chain`)`; Settings ref: `settingsRefFor(deployment, 0)` with `deployment` imported from `off-chain/settings.json`.
- [ ] **Step 1: Test** `formatTusdm` and `friendlyError` cases above in `format.test.ts`.
- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** `format.ts`, then `lease-client.ts` (browser-only module: guard `typeof window`).
- [ ] **Step 4: Run** `npm test` → PASS; `cd ../off-chain && npm run build` then `cd ../web && npm install && npm run build` → succeeds.
- [ ] **Step 5: Commit** `feat(web): browser lease client over the off-chain library`.

### Task 3: `/demo` page

**Files:**
- Create: `web/src/app/demo/page.tsx`, `web/src/components/demo/tenant-panel.tsx`, `web/src/components/demo/investor-panel.tsx`
- Modify: `web/src/app/page.tsx` (CTA "Ver la demo" → `/demo`), `web/README.md` (how to run the demo: `web/.env.local` with `DEMETER_API_KEY` and `NEXT_PUBLIC_LEASE_SEED`, Lace on preprod with collateral)

**Interfaces:**
- Consumes: everything Task 2 produces.

- [ ] **Step 1:** Tenant panel (client component): "Conectar Lace" → shows address; status card (cuotas pagadas, participación `equity / target` with a progress bar, cuota); buttons "Pagar cuota" / "Salir del contrato" disabled while a tx is pending; after submit shows "Transacción enviada" + Cardanoscan link `https://preprod.cardanoscan.io/transaction/<hash>`, then re-reads the lease every 10 s until `paid` changes (max 3 min). Errors via `friendlyError`.
- [ ] **Step 2:** Investor panel: treasury address (shortened), "Renta recibida: <formatTusdm(rentTotal)> en <rentCount> cuotas", refreshed with the tenant panel (shared state in `page.tsx`).
- [ ] **Step 3:** Empty states: no seed → "Falta configurar NEXT_PUBLIC_LEASE_SEED"; lease not found → "Este contrato ya terminó (completado o el inquilino salió)."
- [ ] **Step 4: Run** `npm run lint && npm run build` → succeed; `npm run dev`, open `/demo` without a wallet → status and investor panel render from chain.
- [ ] **Step 5: Commit** `feat(web): lease demo page for tenant and investor`.

### Task 4: Three-wallet preprod run (needs the user)

**Stop before this task and ask:** Lace wallets `aire-inquilino` (with tADA, tUSDM and collateral set) and `aire-inversor` (address only), `RESIDENT_MNEMONIC` of `aire-inquilino` in `off-chain/.env.local`.

- [ ] **Step 1:** `lease-open <inquilino-addr> <inversor-addr> 10000000 2500 50000000` → put the printed seed in `web/.env.local`.
- [ ] **Step 2:** User pays 2 installments from `/demo` with Lace; investor panel shows `15,00 tUSDM en 2 cuotas`.
- [ ] **Step 3:** Append the run (tx links) to `docs/preprod.md` under "Web demo (three wallets)".
- [ ] **Step 4: Commit** `docs: three-wallet web demo run on preprod`.
