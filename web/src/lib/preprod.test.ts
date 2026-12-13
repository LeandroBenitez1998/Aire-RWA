import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSeed } from "aire-off-chain";
import { PREPROD } from "./preprod.ts";

test("the preprod defaults are well-formed, so a fresh clone runs the demo", () => {
  assert.doesNotThrow(() => parseSeed(PREPROD.leaseSeed));
  assert.doesNotThrow(() => parseSeed(PREPROD.fundSeed));
  const managers = PREPROD.fundManagers.split(",");
  assert.equal(managers.length, 3);
  for (const m of managers) assert.match(m, /^[0-9a-f]{56}$/);
  assert.ok(Number(PREPROD.fundThreshold) >= 1 && Number(PREPROD.fundThreshold) <= managers.length);
});
