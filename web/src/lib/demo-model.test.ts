import { test } from "node:test";
import assert from "node:assert/strict";
import { fundYield, installmentsLeft, installmentsLeftText, parseRole, sharePrice, splitPercent, timelineEntries, fundTimelineEntries } from "./demo-model.ts";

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

test("timeline labels open and each installment", () => {
  assert.deepEqual(
    timelineEntries(["a", "b", "c"], null).map((e) => e.label),
    ["Contrato abierto", "Cuota 1", "Cuota 2"],
  );
});

test("ended lease ends with a close entry", () => {
  assert.deepEqual(
    timelineEntries(["a", "b", "c"], "exit").map((e) => e.label),
    ["Contrato abierto", "Cuota 1", "Salida del inquilino"],
  );
});

test("unknown end reads as closed", () => {
  assert.equal(timelineEntries(["a", "b"], "closed").at(-1)?.label, "Contrato cerrado");
});

test("empty history gives an empty timeline", () => {
  assert.deepEqual(timelineEntries([], null), []);
});

test("installmentsLeftText reads naturally for every count", () => {
  assert.equal(installmentsLeftText(0), "Llegaste a la meta de participación.");
  assert.equal(installmentsLeftText(1), "Te falta 1 cuota para llegar a la meta de participación.");
  assert.equal(installmentsLeftText(20), "Te faltan 20 cuotas para llegar a la meta de participación.");
});

test("parseRole reads the two known roles", () => {
  assert.equal(parseRole("inquilino"), "inquilino");
  assert.equal(parseRole("inversor"), "inversor");
});

test("parseRole falls back to the tenant for missing or unknown values", () => {
  assert.equal(parseRole(null), "inquilino");
  assert.equal(parseRole("admin"), "inquilino");
});

test("fundYield: one 0,40 rent on a 40 tUSDM fund is 1% per installment, ~12% a year", () => {
  assert.deepEqual(fundYield(400_000n, 40_000_000n), { perInstallment: 0.01, annual: 0.12 });
});

test("fundYield: an empty fund has no yield", () => {
  assert.equal(fundYield(400_000n, 0n), null);
});

test("sharePrice: assets per share, 1 before the first deposit", () => {
  assert.equal(sharePrice(40_400_000n, 40_000_000n), 1.01);
  assert.equal(sharePrice(0n, 0n), 1);
});

test("fund timeline: open first, then your investments, rent and other investor moves", () => {
  assert.deepEqual(
    fundTimelineEntries(["open", "rent", "mine", "other"], new Set(["rent"]), new Set(["mine"])),
    [
      { label: "Fondo abierto", txHash: "open" },
      { label: "Alquiler cobrado", txHash: "rent" },
      { label: "Tu inversión", txHash: "mine" },
      { label: "Inversión o retiro", txHash: "other" },
    ],
  );
});
