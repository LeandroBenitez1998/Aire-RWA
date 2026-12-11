import { test } from "node:test";
import assert from "node:assert/strict";
import { installmentsLeft, installmentsLeftText, splitPercent, timelineEntries } from "./demo-model.ts";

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
