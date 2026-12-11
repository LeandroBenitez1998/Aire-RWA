# Lease Off-chain Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** MeshJS transactions `open`, `pay`, `complete`, `exit` for the lease validator, proven on a Yaci devnet with the pause scenario (pay → pause → pay rejected → exit while paused), then run on preprod in tUSDM.

**Architecture:** Adapt the existing uncommitted `off-chain/src/lease.ts` (written against the old ABI) instead of rewriting it. The payment asset becomes a constructor input; `resident`/`treasury` are encoded as Plutus `Address` data; every output goes to the exact datum address. CLI commands sit next to the gift-card ones in `src/cli.ts` and the Justfile.

**Tech Stack:** TypeScript, `@meshsdk/core` 2.0.1 (`TxBuilder`), `@contracts-library/meshjs` 0.2.0, vitest 2, Yaci DevKit.

**Spec:** `spec/rent-to-own.md` (protocol, ABI, invariants) and `docs/superpowers/specs/2026-12-10-lease-payment-asset-design.md`.

## Global Constraints

- Validator parameter order: `(seed, pay_policy, pay_name, settings_policy, settings_token_name)`; ADA = `("", "")`.
- tUSDM preprod: policy `e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9`, asset name `0014df10745553444d`.
- Datum field order: `resident: Address, operator: VerificationKeyHash, treasury: Address, installment, equity_bps, equity_target, paid, equity`.
- `equityShare = installment * equityBps / 10000n` (integer division, same as on-chain).
- Golden rules (AGENTS.md): read the blueprint only via the bundled `blueprint.generated.ts` (`npm run bundle-blueprint` after `just build` in `on-chain/`); `.env` connection URLs are never hand-edited; degrade gracefully when the blueprint is missing.
- Consult skills `mesh-transaction` and `mesh-core-cst` for Mesh 2 APIs (address Plutus data, `TxBuilder`, `plan()`).
- Commits: Conventional Commits, no AI attribution / Co-Authored-By lines. Never commit `.env`, mnemonics or API keys.

## Review Focus

1. tUSDM lease `pay`: continuing output keeps at least the input's lovelace (on-chain drain guard) and adds exactly `e` tUSDM. → `pay plan keeps lovelace and adds e tUSDM` (Task 2).
2. Rent below min-UTxO (0.75 tUSDM output, or 0.75 ADA): builder pads lovelace; rent quantity still ≥ `installment - e`. → `pay plan pads rent to min-UTxO` (Task 2).
3. Resident given as a base address (payment + stake key): equity goes to that exact address, not the enterprise one. → `datum round-trips a base address` (Task 1) and Task 3 devnet run.
4. Stale state: `pay` after the target is reached, `complete` below target, `exit` without all equity tokens in the wallet → clear error before submit. → `pay rejects at target`, `complete rejects below target`, `exit rejects missing equity` (Task 2).
5. Missing blueprint: importing the library and `getScripts` without a bundled blueprint throws the existing "No blueprint was bundled" message, not a crash at import. → existing behaviour, assert in `lease scripts` (Task 1).

---

### Task 1: New ABI — payment asset and Address datum

**Files:**
- Modify: `off-chain/src/lease.ts` (types, `encodeLeaseDatum`, `decodeLeaseDatum`, `validateTerms`, `getScripts`, `LeaseContractInput`)
- Modify: `off-chain/src/lease.test.ts`
- Regenerate: `off-chain/src/blueprint.generated.ts` (via `cd on-chain && just build && cd ../off-chain && npm run bundle-blueprint`)

**Interfaces:**
- Produces:
  - `export type PayAsset = { policyId: string; assetName: string }`; `export const ADA: PayAsset = { policyId: "", assetName: "" }`; `export const TUSDM_PREPROD: PayAsset` (ids above).
  - `export function payUnit(a: PayAsset): string` → `"lovelace"` for ADA, else `policyId + assetName`.
  - `LeaseDatum.resident: string` and `LeaseDatum.treasury: string` are **bech32 addresses**; `operator` stays a key-hash hex.
  - `encodeLeaseDatum(d: LeaseDatum): Data` / `decodeLeaseDatum(cbor: string, networkId: 0 | 1): LeaseDatum` (Address ↔ Plutus `Constr 0 [payment_cred, Option<stake>]`).
  - `validateTerms(t: LeaseTerms & { residentAddress: string; operatorAddress: string; treasuryAddress: string }): void`.
  - `LeaseContractInput.payAsset: PayAsset`.

- [ ] **Step 1: Write failing tests in `lease.test.ts`**
  - `datum round-trips a base address`: resident = base address (payment `aa…`, stake `dd…`, testnet), treasury = enterprise key address; `decodeLeaseDatum(serializeData(encodeLeaseDatum(d)), 0)` deep-equals `d`.
  - `datum round-trips a script treasury`: treasury = script address of hash `55…`; round-trip equal.
  - `validateTerms rejects a script resident`: throws `/resident must be a key address/`.
  - `scripts differ by payment asset`: `getScripts(SEED).policyId` differs between `payAsset: ADA` and `TUSDM_PREPROD` (skipped when `!bundled`).
  - `payUnit`: `payUnit(ADA) === "lovelace"`, `payUnit(TUSDM_PREPROD) === "e675…f4c9" + "0014df10745553444d"`.

- [ ] **Step 2: Run** `cd off-chain && npx vitest run src/lease.test.ts` — Expected: the new tests fail (type errors / wrong datum shape).

- [ ] **Step 3: Implement** the Interfaces above. Address Plutus data via Mesh `pubKeyAddress(pkh, stakeKeyHash?)` / `scriptAddress(hash, stakeKeyHash?)` and `serializeAddressObj(obj, networkId)`; `deserializeAddress` to split a bech32 into hashes. `getScripts` applies `builtinByteString(payAsset.policyId)`, `builtinByteString(payAsset.assetName)` between the seed and the settings params. `validateTerms` keeps the existing amount checks and adds: resident has a payment key hash, all three hashes are 56 hex chars.

- [ ] **Step 4: Run** `cd off-chain && npm run typecheck && npx vitest run src/lease.test.ts` — Expected: all pass.

- [ ] **Step 5: Commit** `git add off-chain/src/lease.ts off-chain/src/lease.test.ts off-chain/src/index.ts off-chain/src/blueprint.generated.ts` — `feat(off-chain): lease bindings for payment asset and address datum`.

### Task 2: Transactions in the payment asset, to exact addresses

**Files:**
- Modify: `off-chain/src/lease.ts` (`open`, `pay`, `complete`, `exit`; delete `addressFor` and the `to` overrides)
- Modify: `off-chain/src/lease.test.ts`

**Interfaces:**
- Consumes: Task 1 (`PayAsset`, `payUnit`, Address datum).
- Produces: `open(input: OpenLeaseInput): Promise<{ built: BuiltTx; seed: SeedUtxo }>`; `pay(seed: SeedUtxo): Promise<BuiltTx>`; `complete(seed: SeedUtxo): Promise<BuiltTx>`; `exit(seed: SeedUtxo): Promise<BuiltTx>`. Signers: resident payment key (from `deserializeAddress(d.resident).pubKeyHash`) + operator.

- [ ] **Step 1: Write failing tests** using `TxBuilder.plan()` (or Mesh's TxEmulator if it evaluates the outputs without a node — see `mesh-transaction`) with a fake provider returning a lease UTxO:
  - `pay plan keeps lovelace and adds e tUSDM`: lease output lovelace ≥ input lovelace; tUSDM = input + 250_000.
  - `pay plan pays rent to the exact treasury address with the out-ref tag` (address string equality, inline datum `Constr 0 [txHash, index]`).
  - `pay plan pads rent to min-UTxO`: rent output tUSDM = 750_000 and lovelace > 0.
  - `pay rejects at target` (`/Equity target reached/`), `complete rejects below target`, `exit rejects missing equity` (wallet UTxOs hold fewer than `datum.equity` equity tokens → `/needs all .* equity tokens/`).
  - `exit returns the full escrow to the resident address` (lovelace + tUSDM).

- [ ] **Step 2: Run** `npx vitest run src/lease.test.ts` — Expected: new tests fail.

- [ ] **Step 3: Implement.** Lease output value = input value with the pay unit increased by `e` (lovelace untouched for tUSDM, `+e` for ADA). Rent and equity outputs use `d.treasury` / `d.resident` verbatim. Complete/Exit outputs carry the whole escrow value minus the burned tokens. `exit` checks the wallet's equity balance before building.

- [ ] **Step 4: Run** `npm run typecheck && npx vitest run` — Expected: all unit tests pass (gift-card tests included).

- [ ] **Step 5: Commit** `feat(off-chain): lease transactions in the payment asset to exact addresses`.

### Task 3: Pause scenario on Yaci devnet

**Files:**
- Modify: `off-chain/src/lease.integration.test.ts`

**Interfaces:**
- Consumes: Task 2 methods; `launchSettings`, `ProtocolSettings` from `settings.ts`; `waitForTx` from `node.ts`.

- [ ] **Step 1: Rewrite the devnet test** as one ordered scenario (ADA asset; resident = a second wallet derived from the same mnemonic account index 1 so resident ≠ payer):
  1. launch Settings (unpaused) → 2. `open` (resident + operator sign) → 3. `pay` ×2, assert `findLease` datum `paid == 2`, `equity == 2e`, resident holds `2e` equity → 4. pause → 5. `pay` submission rejected (assert the error, lease datum unchanged) → 6. `exit` by the resident while paused succeeds, `findLease` is `undefined`, resident received the escrow → 7. unpause.

- [ ] **Step 2: Run** `just -f devnet/Justfile dev` (separate terminal), then `cd off-chain && npx vitest run src/lease.integration.test.ts` — Expected: scenario passes; skipped (not failed) when `INDEXER_URL` is blank.

- [ ] **Step 3: Commit** `test(off-chain): devnet lease scenario with pause and exit`.

### Task 4: CLI and docs

**Files:**
- Modify: `off-chain/src/cli.ts`, `off-chain/Justfile`, `off-chain/.env.example`, `README.md` (lease section)

**Interfaces:**
- Consumes: Task 2 methods.
- Produces: commands `lease-open <resident-addr> <treasury-addr> <installment> <equity-bps> <target>`, `lease-pay <seed>`, `lease-complete <seed>`, `lease-exit <seed>`, `lease-status <seed>` where `<seed>` is `txhash#index`; Justfile recipes with the same names. `PAY_ASSET` env (`ada` | `tusdm`), default `ada` when `INDEXER_URL` is set, otherwise `tusdm`.

- [ ] **Step 1: Test** `parseSeed("abc…#1")` and `payAssetFromEnv()` defaults in `lease.test.ts` (failing first).
- [ ] **Step 2: Implement** the commands; `lease-open` prints the seed and the explorer link for preprod (`https://preprod.cardanoscan.io/transaction/<hash>`); `lease-status` prints paid / equity / target and the asset.
- [ ] **Step 3: Run** `npm run typecheck && npx vitest run` and `just -f off-chain/Justfile --list` (new recipes listed).
- [ ] **Step 4: Commit** `feat(off-chain): lease CLI commands`.

### Task 5: Preprod run in tUSDM (needs the user)

**Stop before this task and ask:** it needs a funded preprod wallet (`MNEMONIC`), a Demeter Blockfrost key (`DEMETER_API_KEY`), tUSDM from tusdm.moneta.global, and `CARDANO_NETWORK=preprod` in `.env`. Secrets stay in `.env` (never committed).

- [ ] **Step 1:** `just -f off-chain/Justfile settings-init` → save the Settings tx hash.
- [ ] **Step 2:** `lease-open` with demo terms (installment 10 tUSDM = `10000000`, 2500 bps, target 50 tUSDM), `lease-pay` ×2, `pause`, failed `lease-pay`, `lease-exit`, `unpause`.
- [ ] **Step 3:** Record every tx hash with its Cardanoscan link in `docs/preprod.md` (the run's evidence).
- [ ] **Step 4: Commit** `docs: preprod lease run with transaction evidence`.
