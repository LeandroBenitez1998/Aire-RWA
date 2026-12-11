import { test } from "node:test";
import assert from "node:assert/strict";
import { installmentsLeft, splitPercent } from "./demo-model.ts";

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
