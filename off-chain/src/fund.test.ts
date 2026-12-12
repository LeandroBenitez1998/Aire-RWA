import { scriptAddress, serializeAddressObj, serializeData } from "@meshsdk/core";
import type { UTxO } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
import {
  decodeFundDatum,
  FundContract,
  encodeFundDatum,
  fundStateOf,
  payoutFor,
  sharesFor,
  updateParts,
  type FundScripts,
} from "./fund.js";
import { payUnit, TUSDM_PREPROD } from "./lease.js";

const UNIT = payUnit(TUSDM_PREPROD);
const SCRIPTS: FundScripts = {
  script: "",
  policyId: "5".repeat(56),
  address: serializeAddressObj(scriptAddress("5".repeat(56)), 0),
  fundUnit: "5".repeat(56) + "66756e64",
  shareUnit: "5".repeat(56) + "7368617265",
};

function utxo(index: number, amount: Record<string, bigint>, datumShares?: bigint, address = SCRIPTS.address): UTxO {
  return {
    input: { txHash: "0".repeat(64), outputIndex: index },
    output: {
      address,
      amount: Object.entries(amount).map(([unit, q]) => ({ unit, quantity: q.toString() })),
      plutusData: datumShares === undefined ? undefined : serializeData(encodeFundDatum(datumShares), "Mesh"),
    },
  };
}

describe("share math", () => {
  it("mints 1:1 on the first deposit", () => {
    expect(sharesFor(40_000_000n, 0n, 0n)).toBe(40_000_000n);
  });

  it("mints at the pooled price once rent arrived", () => {
    // 40 tUSDM + 0.4 rent backing 40 shares: 10.1 tUSDM buys 10 shares.
    expect(sharesFor(10_100_000n, 40_400_000n, 40_000_000n)).toBe(10_000_000n);
  });

  it("rounds the minted shares down", () => {
    expect(sharesFor(1n, 3n, 2n)).toBe(0n);
  });

  it("refuses deposits into a fund with shares but no assets", () => {
    expect(() => sharesFor(1n, 0n, 10n)).toThrow(/deposits are closed/);
  });

  it("pays a burn its proportional part, rounded down", () => {
    expect(payoutFor(10_000_000n, 40_400_000n, 40_000_000n)).toBe(10_100_000n);
    expect(payoutFor(1n, 5n, 3n)).toBe(1n);
  });

  it("refuses to burn more shares than exist", () => {
    expect(() => payoutFor(11n, 100n, 10n)).toThrow(/between 1 and 10/);
  });
});

describe("fund state", () => {
  it("round-trips the datum", () => {
    expect(decodeFundDatum(serializeData(encodeFundDatum(42n), "Mesh"))).toBe(42n);
  });

  it("counts the state plus pending rent as the fund's assets", () => {
    const state = utxo(0, { lovelace: 2_000_000n, [SCRIPTS.fundUnit]: 1n, [UNIT]: 40_000_000n }, 40_000_000n);
    const rent = utxo(1, { lovelace: 1_200_000n, [UNIT]: 400_000n });
    const fund = fundStateOf([rent, state], SCRIPTS, TUSDM_PREPROD)!;
    expect(fund.state).toBe(state);
    expect(fund.foreign).toEqual([rent]);
    expect(fund.assets).toBe(40_400_000n);
    expect(fund.shares).toBe(40_000_000n);
  });

  it("picks the largest rent UTxOs first and skips ones carrying other tokens", () => {
    const state = utxo(0, { lovelace: 2_000_000n, [SCRIPTS.fundUnit]: 1n, [UNIT]: 40_000_000n }, 40_000_000n);
    const spam = Array.from({ length: 25 }, (_, i) => utxo(10 + i, { lovelace: 1_200_000n, [UNIT]: 1n }));
    const junk = utxo(2, { lovelace: 1_200_000n, [UNIT]: 9_000_000n, ["ab".repeat(28) + "6a756e6b"]: 1n });
    const rent = utxo(1, { lovelace: 1_200_000n, [UNIT]: 400_000n });
    const fund = fundStateOf([...spam, junk, state, rent], SCRIPTS, TUSDM_PREPROD)!;
    expect(fund.foreign[0]).toBe(rent);
    expect(fund.foreign).not.toContain(junk);
    expect(fund.foreign).toHaveLength(20);
  });

  it("is undefined without the thread NFT", () => {
    expect(fundStateOf([utxo(1, { lovelace: 1n, [UNIT]: 5n })], SCRIPTS, TUSDM_PREPROD)).toBeUndefined();
  });

  it.skipIf(!hasBundledBlueprint())("builds a harvest that spends every rent UTxO and mints nothing", () => {
    const real = new FundContract({
      provider: undefined as never,
      wallet: undefined as never,
      network: "preprod",
      payAsset: TUSDM_PREPROD,
    }).getScripts({ txHash: "0".repeat(64), outputIndex: 0 });
    const state = utxo(0, { lovelace: 2_000_000n, [real.fundUnit]: 1n, [UNIT]: 40_000_000n }, 40_000_000n, real.address);
    const rent = utxo(1, { lovelace: 1_200_000n, [UNIT]: 400_000n }, undefined, real.address);
    const fund = fundStateOf([state, rent], real, TUSDM_PREPROD)!;
    const labels = updateParts(fund, TUSDM_PREPROD, 0n, fund.assets, 4310).map((p) =>
      "label" in p ? p.label : undefined,
    );
    expect(labels).toEqual(["fundState", "rent0", "fund"]);
  });
});
