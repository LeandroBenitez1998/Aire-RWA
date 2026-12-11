# Demo Escrow Story Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/demo` show the idea "una cuota, dos miradas" and prove the escrow: a split bar per installment, a middle Escrow panel, an on-chain timeline, and a rehearsed pause + exit moment.

**Architecture:** No contract change. `lease-client.ts` exposes more of what it already reads (the share, the escrow UTxO, the script address, the equity unit) plus one new read for the script address's tx history. Pure helpers in a new `demo-model.ts` carry the logic and the unit tests; components stay presentational. Three columns: Inquilino | Escrow | Inversor, a timeline below.

**Tech Stack:** Next.js 16, React 19, Tailwind 4 + `tw-animate-css` (already installed), MeshJS via `aire-off-chain`, Blockfrost through `/api/chain`. Tests: `node --test src/lib/*.test.ts`.

**Spec:** The user's proposal (2026-12-11, items 1–5 plus "Detalles chicos"), summarized in Source below; `spec/rent-to-own.md` for contract behavior (equity tokens minted 1:1 with escrow, `Exit` ignores pause).

## Source (user proposal, condensed)

1. Visible split next to "Pagar cuota": rent to the investor vs. savings of the tenant; on a confirmed payment the bar animates and the amount "travels" to each panel.
2. Middle panel "Escrow (el contrato)": locked tUSDM, equity tokens issued, link to the contract address on Cardanoscan.
3. On-chain timeline: Contrato abierto → Cuota 1 → Cuota 2 → Salida, each linking to Cardanoscan.
4. Pause + exit "wow" moment: rehearsal only, no code.
5. Story copy on top and "installments left" on the tenant card.
Details: error text overflows its card (`break-all`); show that the equity tokens appear in the tenant's Lace.

## Global Constraints

- UI copy in Spanish; code, comments, identifiers in English.
- Amounts come from the lease datum, never hardcoded: with the live lease (installment 10 tUSDM, 2500 bps) the split is **7,50 rent / 2,50 savings**, not 75/25.
- tUSDM has 6 decimals (on-chain CIP-68); format with `formatTusdm`. Equity tokens are 1:1 base units of tUSDM, so the same formatter applies.
- Legal framing (`spec/rent-to-own.md`, landing disclaimer): equity is an economic participation, not direct ownership. Copy must not say "sos dueño"; use "llegás a la meta de participación".
- No real person's name or identifying details in the UI (story copy is anonymized; see Task 4).
- Cardanoscan base: `https://preprod.cardanoscan.io` (`/address/<addr>`, `/transaction/<hash>`, `/token/<unit>`).
- No new dependencies.

## Review Focus

1. Lease ended (exit/complete): `view === null` but the timeline must still render, ending in "Salida del inquilino" or "Contrato completado". Pinned by `timelineEntries` test "ended lease ends with a close entry".
2. Equity already at target: `installmentsLeft` must return 0, never negative. Pinned by a test.
3. Share that does not divide the remaining amount: `installmentsLeft` rounds up. Pinned by a test.
4. Timeline read fails (quota, proxy 403/500): the demo panels keep working and the timeline shows the error text; it must not blank the page. Checked manually in Task 3, Step 6.
5. Long error strings (Mesh/Plutus traces) wrap inside the tenant card. Checked manually in Task 2, Step 6.

---

### Task 1: Expose split, escrow and installments left

**Files:**
- Create: `web/src/lib/demo-model.ts`, `web/src/lib/demo-model.test.ts`
- Modify: `web/src/lib/lease-client.ts` (`LeaseView`, `readLease`, new `leaseAddresses`)

**Interfaces:**
- Produces in `demo-model.ts`:
  - `installmentsLeft(v: { equity: bigint; target: bigint; share: bigint }): number`
  - `splitPercent(v: { share: bigint; installment: bigint }): number` (savings share, 0–100, integer)
- Produces in `lease-client.ts`:
  - `LeaseView` gains `share: bigint` (= `equityShare(d)`), `rent: bigint` (= `installment − share`), `escrowHeld: bigint` (tUSDM in the lease UTxO, read from `state.utxo.output.amount`), `escrowAddress: string`, `equityUnit: string`.
  - `leaseAddresses(): { escrowAddress: string; equityUnit: string } | null` — pure, from `contract(...).getScripts(seed)`; null when the seed is unset. Works after the lease ended.

- [ ] **Step 1: Write the failing tests** in `demo-model.test.ts`:

```ts
test("installmentsLeft counts the remaining installments", () => {
  assert.equal(installmentsLeft({ equity: 0n, target: 50_000_000n, share: 2_500_000n }), 20);
});
test("installmentsLeft rounds up a partial installment", () => {
  assert.equal(installmentsLeft({ equity: 1_000_000n, target: 5_000_000n, share: 3_000_000n }), 2);
});
test("installmentsLeft is 0 at or past the target", () => {
  assert.equal(installmentsLeft({ equity: 50_000_000n, target: 50_000_000n, share: 2_500_000n }), 0);
});
test("splitPercent is the savings share of the installment", () => {
  assert.equal(splitPercent({ share: 2_500_000n, installment: 10_000_000n }), 25);
});
```

- [ ] **Step 2: Run** `cd web && node --test src/lib/demo-model.test.ts` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement** both helpers (bigint math, `Number()` only on the final result).
- [ ] **Step 4: Run** the same command — Expected: 4 pass.
- [ ] **Step 5: Extend `LeaseView` / `readLease` and add `leaseAddresses`** as in Interfaces. `escrowHeld` sums the pay unit in `state.utxo.output.amount`.
- [ ] **Step 6: Verify** `just -f web/Justfile test` — Expected: tests, lint, typecheck all pass.
- [ ] **Step 7: Commit** `feat(web): expose installment split and escrow state`

### Task 2: Split bar, Escrow panel, three columns

**Files:**
- Create: `web/src/components/demo/split-bar.tsx`, `web/src/components/demo/escrow-panel.tsx`
- Modify: `web/src/components/demo/tenant-panel.tsx`, `web/src/components/demo/investor-panel.tsx`, `web/src/app/demo/page.tsx`, `web/src/app/globals.css` (one keyframe if `tw-animate-css` lacks a fitting one)

**Interfaces:**
- Consumes: Task 1 `LeaseView` fields, `installmentsLeft`, `splitPercent`.
- Produces: `SplitBar({ rent, share, pulse }: { rent: bigint; share: bigint; pulse: number })` — `pulse` is a counter; each increment replays the animation (use it as the React `key`). `EscrowPanel({ view }: { view: LeaseState })`. `TenantPanel` gains prop `onPaid: () => void`, called once the poll sees `paid` change.

- [ ] **Step 1: `SplitBar`** — two segments, widths from `splitPercent`; left segment "Alquiler → inversor" with `formatTusdm(rent)`, right "Ahorro → escrow" with `formatTusdm(share)`. On a new `pulse`, segments fade/slide in and a small "+X" badge floats toward each side (`tw-animate-css` `animate-in fade-in slide-in-from-*`).
- [ ] **Step 2: Tenant panel** — render `SplitBar` above "Pagar cuota"; add the line "Te faltan {n} cuotas para llegar a la meta de participación" (`installmentsLeft`); add a note under the equity line: "Tus tokens de participación están en tu Lace (Lace los muestra sin decimales)" with a link to `/token/<equityUnit>`; error `<p>` gets `break-words [overflow-wrap:anywhere]`.
- [ ] **Step 3: `EscrowPanel`** — title "Escrow (el contrato)"; rows: "tUSDM bloqueados" = `formatTusdm(escrowHeld)`, "Tokens de participación emitidos" = `formatTusdm(equity)`, "Dirección del contrato" short address linking to `/address/<escrowAddress>`; footer line "Nadie más que el inquilino puede retirar este ahorro, y solo saliendo del contrato."
- [ ] **Step 4: Page** — `md:grid-cols-3` Inquilino | Escrow | Inversor; hold `pulse` state in the page, incremented by `onPaid`, passed to `SplitBar` and to the Escrow/Investor panels so their amounts flash (`animate-in zoom-in-95` keyed on `pulse`).
- [ ] **Step 5: Verify** `just -f web/Justfile test` — Expected: pass. `npm --prefix web run build` — Expected: success.
- [ ] **Step 6: Manual check** in `just -f web/Justfile dev` at `/demo`: three columns on desktop, stacked on mobile width; with the lease paused, the "pausado" error wraps inside the card.
- [ ] **Step 7: Commit** `feat(web): show the installment split and the escrow panel`

### Task 3: On-chain timeline

**Files:**
- Modify: `web/src/lib/demo-model.ts`, `web/src/lib/demo-model.test.ts`, `web/src/lib/lease-client.ts`, `web/src/app/demo/page.tsx`
- Create: `web/src/components/demo/timeline.tsx`

**Interfaces:**
- Produces in `demo-model.ts`: `type TimelineEntry = { label: string; txHash: string }` and `timelineEntries(txHashes: string[], ended: "exit" | "complete" | "closed" | null): TimelineEntry[]` — input oldest first; first = "Contrato abierto", middle = "Cuota 1", "Cuota 2", …; when `ended` is set the last becomes "Salida del inquilino", "Contrato completado" or "Contrato cerrado".
- Produces in `lease-client.ts`: `readTimelineTxs(escrowAddress: string): Promise<string[]>` — `GET /api/chain/addresses/<addr>/transactions?order=asc`, maps `tx_hash`; throws with `chainStatusMessage` text on a non-OK status.
- `ended` value: lease alive (`view` not null) → `null`; lease gone and this page ran the exit → `"exit"`; lease gone, cause unknown (page reloaded) → `"closed"`. No chain decoding needed.

- [ ] **Step 1: Write the failing tests:**

```ts
test("timeline labels open and each installment", () => {
  assert.deepEqual(timelineEntries(["a", "b", "c"], null).map((e) => e.label),
    ["Contrato abierto", "Cuota 1", "Cuota 2"]);
});
test("ended lease ends with a close entry", () => {
  assert.deepEqual(timelineEntries(["a", "b", "c"], "exit").map((e) => e.label),
    ["Contrato abierto", "Cuota 1", "Salida del inquilino"]);
});
test("unknown end reads as closed", () => {
  assert.equal(timelineEntries(["a", "b"], "closed").at(-1)?.label, "Contrato cerrado");
});
test("empty history gives an empty timeline", () => {
  assert.deepEqual(timelineEntries([], null), []);
});
```

- [ ] **Step 2: Run** `cd web && node --test src/lib/demo-model.test.ts` — Expected: the 4 new tests FAIL.
- [ ] **Step 3: Implement** `timelineEntries` and `readTimelineTxs` (signatures above).
- [ ] **Step 4: Run** the same command — Expected: all pass.
- [ ] **Step 5: `Timeline` component and page wiring** — vertical list, newest last, each row links to `/transaction/<hash>`; reload it on mount and after each `refresh`; render it also in the ended state (uses `leaseAddresses()`, not `view`). A failed read shows its message in the timeline box only.
- [ ] **Step 6: Verify** `just -f web/Justfile test` and build — Expected: pass. Manual: timeline shows "Contrato abierto" right after `lease-open`; break the key in `web/.env.local` temporarily → timeline box shows the error, panels still render.
- [ ] **Step 7: Commit** `feat(web): on-chain timeline for the lease`

### Task 4: Story copy and demo script

**Files:**
- Modify: `web/src/app/demo/page.tsx` (hero copy), `web/README.md` (new "Guion de la demo" section)

- [ ] **Step 1: Story line** under the hero paragraph, anonymized: "Caso real de nuestra validación: un monoambiente de USD 40.000 en el conurbano oeste, cuyo dueño ya intentaba venderlo con opción a compra, a mano." No person's name.
- [ ] **Step 2: Demo script** in `web/README.md`, the exact sequence: pay 2 installments from `/demo` → `just -f off-chain/Justfile pause` → try to pay (fails with the paused message) → "Salir del contrato" (works; tenant gets the escrow back; timeline ends in "Salida del inquilino") → `just -f off-chain/Justfile unpause`. Include the pitch line: "Aunque el operador congele todo, el inquilino nunca pierde su plata. Eso no es una promesa en papel, es código." Note: exit ends the lease; a fresh `lease-open` is needed for the next run.
- [ ] **Step 3: Verify** `just -f web/Justfile test` — Expected: pass.
- [ ] **Step 4: Commit** `docs(web): demo story and pause-exit script`
