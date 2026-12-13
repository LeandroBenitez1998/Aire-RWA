import { test } from "node:test";
import assert from "node:assert/strict";
import { chainUpstream, isAllowedChainPath } from "./chain-proxy.ts";

const unit = "e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c90014df10745553444d";
const hash = "ab".repeat(32);

test("allows the Blockfrost endpoints the lease client needs", () => {
  for (const [method, path] of [
    ["GET", "addresses/addr_test1x/utxos"],
    ["GET", `addresses/addr_test1x/utxos/${unit}`],
    ["GET", `txs/${hash}/utxos`],
    ["GET", "epochs/latest/parameters"],
    ["GET", "blocks/latest"],
    ["GET", `scripts/${hash}/cbor`],
    ["POST", "tx/submit"],
    ["POST", "utils/txs/evaluate"],
  ]) {
    assert.equal(isAllowedChainPath(method, path), true, `${method} ${path}`);
  }
});

test("rejects traversal, off-list endpoints and other methods", () => {
  for (const [method, path] of [
    ["GET", "../secret"],
    ["GET", "addresses/../accounts"],
    ["GET", "accounts/stake_test1x"],
    ["POST", "addresses/x/utxos"],
    ["DELETE", "tx/submit"],
    ["GET", ""],
    ["GET", "..%2f..%2fetc"],
    ["GET", "addresses/x%00"],
    ["GET", "addresses//x"],
    ["GET", "network"],
    ["PUT", "tx/submit"],
  ]) {
    assert.equal(isAllowedChainPath(method, path), false, `${method} ${path}`);
  }
});

test("with a Demeter key the proxy reads preprod through Demeter", () => {
  assert.equal(
    chainUpstream("k3y", "epochs/latest", "?x=1"),
    "https://k3y.cardano-preprod.blockfrost-m1.demeter.run/api/v0/epochs/latest?x=1",
  );
});

test("without a key the proxy falls back to the hosted demo's proxy", () => {
  assert.equal(chainUpstream(undefined, "epochs/latest", ""), "https://aire-rwa.vercel.app/api/chain/epochs/latest");
  assert.equal(chainUpstream("  ", "blocks/latest", "?a=b"), "https://aire-rwa.vercel.app/api/chain/blocks/latest?a=b");
});
