import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvestment, checkPayment, financingStatus, holdingValue, LOW_ADA, mintPreview, tenantOf, yieldSources } from "./invest.ts";

const FUND = "addr_test1fund";
const open = { treasury: FUND, equity: 250_000n, target: 6_000_000n };

test("financing is open only for an unmet lease that pays into the fund", () => {
  assert.deepEqual(financingStatus(open, FUND), { open: true, reason: null });
});

test("financing is closed while loading, on read errors and when the lease ended", () => {
  assert.equal(financingStatus(undefined, FUND).open, false);
  assert.match(financingStatus("boom", FUND).reason ?? "", /No pudimos leer/);
  assert.match(financingStatus(null, FUND).reason ?? "", /ya terminó/);
});

test("financing is closed when the fund is missing, is not the treasury, or the target is met", () => {
  assert.match(financingStatus(open, null).reason ?? "", /fondo no está configurado/);
  assert.match(financingStatus({ ...open, treasury: "addr_other" }, FUND).reason ?? "", /no se paga al fondo/);
  assert.match(financingStatus({ ...open, equity: 6_000_000n }, FUND).reason ?? "", /meta/);
});

const base = { amount: 10_000_000n, balance: 50_000_000n, ada: 10_000_000n, shares: 10_000_000n };

test("a funded wallet with a valid amount can invest", () => {
  assert.deepEqual(checkInvestment(base), { ok: true, message: null, warning: null });
});

test("no tUSDM blocks investing, whatever the amount", () => {
  const r = checkInvestment({ ...base, balance: 0n });
  assert.equal(r.ok, false);
  assert.match(r.message ?? "", /no tiene tUSDM/);
});

test("an amount above the balance does not pass; equal to it does", () => {
  const over = checkInvestment({ ...base, amount: 50_000_001n });
  assert.equal(over.ok, false);
  assert.match(over.message ?? "", /No te alcanza/);
  assert.equal(checkInvestment({ ...base, amount: 50_000_000n }).ok, true);
});

test("an empty amount is not ok but shows no error", () => {
  assert.deepEqual(checkInvestment({ ...base, amount: null }), { ok: false, message: null, warning: null });
});

test("a deposit that mints no shares is rejected", () => {
  const r = checkInvestment({ ...base, shares: 0n });
  assert.equal(r.ok, false);
  assert.match(r.message ?? "", /demasiado chico/);
});

test("low tADA warns but does not block", () => {
  const r = checkInvestment({ ...base, ada: LOW_ADA - 1n });
  assert.equal(r.ok, true);
  assert.match(r.warning ?? "", /poco tADA/);
});

test("holdingValue is zero for a wallet without shares instead of throwing", () => {
  assert.equal(holdingValue(0n, 1_000n, 900n), 0n);
  assert.equal(holdingValue(90n, 1_000n, 900n), 100n);
});

test("mintPreview is zero when the fund cannot price a deposit instead of throwing", () => {
  assert.equal(mintPreview(null, 1_000n, 900n), 0n);
  assert.equal(mintPreview(100n, 0n, 900n), 0n);
  assert.equal(mintPreview(100n, 1_000n, 900n), 90n);
});

test("yieldSources says which properties pay rent into the fund and the holder's cut of each new installment", () => {
  const rows = yieldSources(
    [
      { name: "Piloto 1", lease: { treasury: FUND, rent: 750_000n, rentTotal: 750_000n } },
      { name: "Piloto 2", lease: null },
      { name: "Piloto 3", lease: { treasury: "addr_other", rent: 500_000n, rentTotal: 500_000n } },
    ],
    FUND,
    { held: 25n, total: 100n },
  );
  assert.deepEqual(rows, [
    { name: "Piloto 1", status: "activo", rentCollected: 750_000n, rentPerInstallment: 750_000n, yourCut: 187_500n },
    { name: "Piloto 2", status: "terminado", rentCollected: null, rentPerInstallment: 0n, yourCut: 0n },
    { name: "Piloto 3", status: "fuera del fondo", rentCollected: 500_000n, rentPerInstallment: 0n, yourCut: 0n },
  ]);
});

test("yieldSources gives no cut to a wallet without shares or while a lease is loading", () => {
  const [row] = yieldSources(
    [{ name: "Piloto 1", lease: { treasury: FUND, rent: 750_000n, rentTotal: 0n } }],
    FUND,
    { held: 0n, total: 100n },
  );
  assert.equal(row.yourCut, 0n);
  assert.equal(yieldSources([{ name: "x", lease: undefined }], FUND, { held: 1n, total: 1n })[0].status, "leyendo");
});

const RESIDENT = "addr_test1qp7geqhelcswnkf0t4wr988q40uhj2t22v68ngtzsk78qeqp5zcy4uvcpwn69873tkgll85clq6kurtlukfe6c3j0mrqu40cug";
const OTHER = "addr_test1qq7zgr9dxpq4seq9rv4lawkw3k7t3a6k0mjdu76m0vcvuhccx98nut24tzga0vhf4ftf35v90nghrdjj99xnphfyeflsf0sp8g";

test("the tenant's wallet is recognized by its payment key", () => {
  const leases = [{ name: "Piloto 1", resident: RESIDENT }];
  assert.equal(tenantOf(RESIDENT, leases), "Piloto 1");
  assert.equal(tenantOf(OTHER, leases), null);
  assert.equal(tenantOf(OTHER, []), null);
});

test("a tenant's wallet cannot invest, whatever the amount and balance", () => {
  const r = checkInvestment({ ...base, tenantOf: "Piloto 1" });
  assert.equal(r.ok, false);
  assert.match(r.message ?? "", /inquilino de Piloto 1/);
  assert.equal(checkInvestment({ ...base, tenantOf: null }).ok, true);
});

test("checkPayment blocks an installment the tenant cannot cover", () => {
  assert.deepEqual(checkPayment({ tusdm: 500_000n, ada: 5_000_000n, installment: 1_000_000n }), {
    ok: false,
    message: "No te alcanza para la cuota: tenés 0,50 tUSDM y la cuota es 1,00 tUSDM.",
    warning: null,
  });
});

test("checkPayment allows a covered installment and warns on low tADA", () => {
  assert.deepEqual(checkPayment({ tusdm: 1_000_000n, ada: 5_000_000n, installment: 1_000_000n }), {
    ok: true,
    message: null,
    warning: null,
  });
  assert.deepEqual(checkPayment({ tusdm: 3_000_000n, ada: 1_000_000n, installment: 1_000_000n }), {
    ok: true,
    message: null,
    warning: "Tenés poco tADA: las comisiones de red pueden no alcanzar.",
  });
});
