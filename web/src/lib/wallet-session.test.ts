import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clearConnectedAddress,
  getConnectedAddress,
  setConnectedAddress,
} from "./wallet-session.ts";

test("wallet session tracks and clears the connected address", () => {
  clearConnectedAddress();
  assert.equal(getConnectedAddress(), null);

  setConnectedAddress("addr_test1abc");
  assert.equal(getConnectedAddress(), "addr_test1abc");

  // Setting the same address is idempotent.
  setConnectedAddress("addr_test1abc");
  assert.equal(getConnectedAddress(), "addr_test1abc");

  clearConnectedAddress();
  assert.equal(getConnectedAddress(), null);
});
