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

  it("prices against the state alone; other UTxOs at the address are ignored", () => {
    const state = utxo(0, { lovelace: 2_000_000n, [SCRIPTS.fundUnit]: 1n, [UNIT]: 40_000_000n }, 40_000_000n);
    const stray = utxo(1, { lovelace: 1_200_000n, [UNIT]: 400_000n });
    const fund = fundStateOf([stray, state], SCRIPTS, TUSDM_PREPROD)!;
    expect(fund.state).toBe(state);
    expect(fund.assets).toBe(40_000_000n);
    expect(fund.shares).toBe(40_000_000n);
  });

  it("is undefined without the thread NFT", () => {
    expect(fundStateOf([utxo(1, { lovelace: 1n, [UNIT]: 5n })], SCRIPTS, TUSDM_PREPROD)).toBeUndefined();
  });

  const SETTINGS_UTXO: UTxO = {
    input: { txHash: "9".repeat(64), outputIndex: 0 },
    output: { address: SCRIPTS.address, amount: [{ unit: "lovelace", quantity: "2000000" }] },
  };

  it.skipIf(!hasBundledBlueprint())("builds a deposit that spends only the state and reads Settings", () => {
    const real = new FundContract({
      provider: undefined as never,
      wallet: undefined as never,
      network: "preprod",
      payAsset: TUSDM_PREPROD,
      settings: { policyId: "1".repeat(56), tokenName: "73657474696e6773", address: SCRIPTS.address },
    }).getScripts({ txHash: "0".repeat(64), outputIndex: 0 });
    const state = utxo(0, { lovelace: 2_000_000n, [real.fundUnit]: 1n, [UNIT]: 40_000_000n }, 40_000_000n, real.address);
    const stray = utxo(1, { lovelace: 1_200_000n, [UNIT]: 400_000n }, undefined, real.address);
    const fund = fundStateOf([state, stray], real, TUSDM_PREPROD)!;
    const parts = updateParts(fund, TUSDM_PREPROD, 10_000_000n, 50_000_000n, 4310, SETTINGS_UTXO) as unknown as {
      kind: string;
      label?: string;
    }[];
    expect(parts.map((p) => p.label)).toEqual(["fundState", "shares", "settings", "fund"]);
    expect(parts.find((p) => p.label === "settings")?.kind).toBe("referenceInput");
  });

  it("refuses a zero-share update: rent arrives through a lease payment", () => {
    const state = utxo(0, { lovelace: 2_000_000n, [SCRIPTS.fundUnit]: 1n, [UNIT]: 1n }, 1n);
    const fund = fundStateOf([state], SCRIPTS, TUSDM_PREPROD)!;
    expect(() => updateParts(fund, TUSDM_PREPROD, 0n, 2n, 4310, SETTINGS_UTXO)).toThrow(/lease payment/);
  });
});
