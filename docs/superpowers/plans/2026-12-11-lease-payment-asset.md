# Lease Payment Asset + Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Denominate lease installments in a per-lease payment asset (tUSDM or ADA) and pin rent/equity outputs to exact addresses.

**Architecture:** Two new validator parameters `pay_policy`, `pay_name` select the asset; ADA is `("", "")` and goes through the same `assets.quantity_of` path. `resident` and `treasury` become full `Address` values compared by equality. All changes stay in `on-chain/validators/lease.ak` plus the spec.

**Tech Stack:** Aiken v1.1.24, aiken-lang/stdlib v4.0.0, contracts-library-aiken v0.1.0.

**Spec:** `docs/superpowers/specs/2026-12-10-lease-payment-asset-design.md` (and `spec/rent-to-own.md`, which this plan updates).

## Global Constraints

- Run Aiken with `export PATH="$HOME/.aiken/bin:$PATH"`; loop is `cd on-chain && aiken fmt && aiken check`.
- stdlib v4: value type is `Assets`; cast to `Data` via annotated `let raw: Data = x`.
- Parameter order (off-chain ABI): `(seed, pay_policy, pay_name, settings_policy, settings_token_name)`.
- Blueprint names stay `lease.lease.mint` / `lease.lease.spend`.
- `Exit` must never read Settings and must work while paused.
- Commits: Conventional Commits, no AI attribution / Co-Authored-By lines.

## Review Focus

1. ADA lease (`pay_policy == ""`): lovelace is both min-ADA and escrow; the clean-value check must not require a separate payment-asset entry. → `pay_succeeds_ada` (Task 1).
2. tUSDM lease: continuing output holds lovelace + `lease` NFT + tUSDM and nothing else; a fourth asset must fail. → `pay_fails_with_token_dust_tusdm` (Task 1).
3. Escrow growth measured in the payment asset, not lovelace: adding ADA instead of tUSDM must fail. → `pay_fails_escrow_in_ada_for_tusdm_lease` (Task 1).
4. Treasury is a script address (future investor fund): `Pay` must succeed. → `pay_succeeds_to_script_treasury` (Task 2).
5. Same payment key, different stake credential on the rent output must fail. → `pay_fails_rent_to_other_stake_credential` (Task 2).

---

### Task 1: Payment asset parameters

**Files:**
- Modify: `on-chain/validators/lease.ak` (validator params, `clean_value`, `Pay` escrow/rent amounts, test helpers `run_mint`, `run_spend`, `lease_output`, `pay_tx`)

**Interfaces:**
- Produces: `validator lease(seed: OutputReference, pay_policy: PolicyId, pay_name: AssetName, settings_policy: PolicyId, settings_token_name: AssetName)`; `fn clean_value(output: Output, policy_id: PolicyId, pay_policy: PolicyId, pay_name: AssetName) -> Bool`; test helpers take a `pay: (PolicyId, AssetName)` argument (ADA = `("", "")`, tUSDM fixture = `(#"33" * 28 bytes, "tUSDM")`).

- [ ] **Step 1: Update existing tests to pass `("", "")` and add new failing tests**

Thread a `pay` tuple through `run_mint`, `run_spend`, `lease_output` (escrow placed in the pay asset; lovelace fixed at 2_000_000 for tUSDM, `2_000_000 + equity` for ADA), `pay_tx` (rent output carries 750_000 of the pay asset). Rename `pay_succeeds` → `pay_succeeds_ada`. New tests:
  - `pay_succeeds_tusdm`: same flow with the tUSDM fixture; `run_mint(Settle) && run_spend(Pay)` is True.
  - `pay_fails_with_token_dust_tusdm` (fail): continuing output also holds 1 unit of `(#"44"*28, "junk")`.
  - `pay_fails_escrow_in_ada_for_tusdm_lease` (fail): continuing output adds 250_000 lovelace instead of 250_000 tUSDM.

- [ ] **Step 2: Run tests to verify the new ones fail / don't compile**

Run: `cd on-chain && aiken check`
Expected: type errors (validator arity) or the three new tests failing.

- [ ] **Step 3: Implement params and asset-aware checks in `lease.ak`**

`Pay`: escrow check `quantity_of(cont.value, pay_policy, pay_name) >= quantity_of(own.output.value, pay_policy, pay_name) + e`; rent check uses `quantity_of(o.value, pay_policy, pay_name)`. `clean_value`: `without_lovelace(value)` must equal the `lease` NFT alone when `pay_policy == ""`, otherwise the NFT plus exactly the output's own pay-asset quantity. `Open` keeps calling `clean_value` (escrow is 0 there, so tUSDM leases open with NFT only).

- [ ] **Step 4: Run tests**

Run: `cd on-chain && aiken fmt && aiken check`
Expected: all tests pass (24 existing-equivalent + 3 new), 0 warnings.

- [ ] **Step 5: Commit**

```bash
git add on-chain/validators/lease.ak
git commit -m "feat(on-chain): parameterize lease payment asset (tUSDM or ADA)"
```

### Task 2: Address-based resident/treasury + key-hash length

**Files:**
- Modify: `on-chain/validators/lease.ak` (`LeaseDatum`, `valid_terms`, signer lookup, `Pay` output matching, test fixtures)

**Interfaces:**
- Consumes: Task 1 validator signature and `pay` test helpers.
- Produces: `LeaseDatum { resident: Address, operator: VerificationKeyHash, treasury: Address, installment, equity_bps, equity_target, paid, equity }` (field order as written); `fn resident_key(d: LeaseDatum) -> VerificationKeyHash` (fails unless `d.resident.payment_credential` is `VerificationKey`).

- [ ] **Step 1: Switch fixtures to `Address` and add failing tests**

Fixtures: `resident = address.from_verification_key(#"aa"*28) |> address.with_delegation_key(#"dd"*28)`, `treasury = address.from_verification_key(#"cc"*28)`. New tests:
  - `pay_fails_rent_to_other_stake_credential` (fail): rent output address = treasury payment key with delegation key `#"ee"*28`.
  - `pay_fails_equity_to_other_stake_credential` (fail): same for the resident equity output.
  - `pay_succeeds_to_script_treasury`: datum `treasury = address.from_script(#"55"*28)`, rent output to that address; passes.
  - `open_fails_with_script_resident` (fail): `resident = address.from_script(#"aa"*28)`.
  - `open_fails_with_short_operator_hash` (fail): `operator = #"bb"*27`.

- [ ] **Step 2: Run tests to verify failures**

Run: `cd on-chain && aiken check`
Expected: compile errors on datum fields, then the five new tests failing.

- [ ] **Step 3: Implement in `lease.ak`**

`Pay`: rent output matched by `o.address == d.treasury`; equity output by `o.address == d.resident`. Signatures use `resident_key(d)`. `valid_terms` adds: `resident_key(d)` length 28 (`aiken/primitive/bytearray.length`), `operator` length 28, treasury payment credential hash (either `VerificationKey(h)` or `Script(h)`) length 28.

- [ ] **Step 4: Run tests**

Run: `cd on-chain && aiken fmt && aiken check`
Expected: all tests pass, 0 warnings.

- [ ] **Step 5: Commit**

```bash
git add on-chain/validators/lease.ak
git commit -m "fix(on-chain): pin lease outputs to full addresses and check key hash length"
```

### Task 3: Spec, tUSDM id, blueprint

**Files:**
- Modify: `spec/rent-to-own.md`
- Generated: `blueprint/plutus.json` (via build)

**Interfaces:**
- Consumes: Tasks 1–2 parameter order and datum shape.

- [ ] **Step 1: Look up tUSDM on preprod**

Find the preprod tUSDM policy id and hex asset name (Moneta faucet docs at tusdm.moneta.global, or a preprod explorer). Record both, with the source URL.

- [ ] **Step 2: Update `spec/rent-to-own.md`**

Parameters list (new order, `pay_policy`/`pay_name`, ADA = `("", "")`, tUSDM ids from Step 1); datum (`resident: Address`, `treasury: Address`); amounts "in base units of the payment asset" (tUSDM 6 decimals); Pay table row uses address equality; invariant 2 and 3 say "payment asset" instead of lovelace; add `Open` checks (key resident, 28-byte hashes); remove "Stablecoin installments" from Out of scope; add to Known limitations: "Exit stays available after the target is reached, so the resident may withdraw instead of completing (deliberate: savings are never trapped)."

- [ ] **Step 3: Build and check blueprint**

Run: `cd on-chain && just build && python3 -c "import json;v=[x for x in json.load(open('../blueprint/plutus.json'))['validators'] if x['title']=='lease.lease.spend'][0];print([p['title'] for p in v['parameters']])"`
Expected: `['seed', 'pay_policy', 'pay_name', 'settings_policy', 'settings_token_name']`

- [ ] **Step 4: Commit**

```bash
git add spec/rent-to-own.md
git commit -m "docs(spec): payment asset parameter and address-based datum"
```
