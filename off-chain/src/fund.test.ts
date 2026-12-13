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
  requireManagers,
  settleParts,
  sharesFor,
  updateParts,
  validateManagers,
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

const MANAGERS = ["d1".repeat(28), "d2".repeat(28), "d3".repeat(28)];

function utxo(
  index: number,
  amount: Record<string, bigint>,
  datumShares?: bigint,
  address = SCRIPTS.address,
  positions: [string, bigint][] = [],
): UTxO {
  return {
    input: { txHash: "0".repeat(64), outputIndex: index },
    output: {
      address,
      amount: Object.entries(amount).map(([unit, q]) => ({ unit, quantity: q.toString() })),
      plutusData:
        datumShares === undefined ? undefined : serializeData(encodeFundDatum({ shares: datumShares, positions }), "Mesh"),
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
    const datum = { shares: 42n, positions: [["6".repeat(56), 6n], ["7".repeat(56), 7n]] as [string, bigint][] };
    expect(decodeFundDatum(serializeData(encodeFundDatum(datum), "Mesh"))).toEqual(datum);
  });

  it("counts deployed capital at cost next to the cash", () => {
    const state = utxo(0, { lovelace: 2_000_000n, [SCRIPTS.fundUnit]: 1n, [UNIT]: 4_000_000n }, 10_000_000n, SCRIPTS.address, [
      ["6".repeat(56), 6_000_000n],
    ]);
    const fund = fundStateOf([state], SCRIPTS, TUSDM_PREPROD)!;
    expect(fund.assets).toBe(4_000_000n);
    expect(fund.deployed).toBe(6_000_000n);
    // A share still costs one unit after the Deploy: (4 + 6) / 10.
    expect(sharesFor(1_000_000n, fund.assets + fund.deployed, fund.shares)).toBe(1_000_000n);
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
      managers: MANAGERS,
      threshold: 2,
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

describe("managers", () => {
  it("accepts distinct 28-byte keys and a threshold between 1 and their count", () => {
    expect(() => validateManagers(MANAGERS, 2)).not.toThrow();
    expect(() => validateManagers(MANAGERS, 0)).toThrow(/threshold/);
    expect(() => validateManagers(MANAGERS, 4)).toThrow(/threshold/);
    expect(() => validateManagers([MANAGERS[0]!, MANAGERS[0]!], 1)).toThrow(/distinct/);
    expect(() => validateManagers(["ab"], 1)).toThrow(/28-byte/);
  });

  it("counts each manager once and ignores other keys", () => {
    expect(requireManagers([MANAGERS[0]!, MANAGERS[2]!], MANAGERS, 2)).toEqual([MANAGERS[0], MANAGERS[2]]);
    expect(() => requireManagers([MANAGERS[0]!, MANAGERS[0]!], MANAGERS, 2)).toThrow(/2 of the fund's 3 managers/);
    expect(() => requireManagers([MANAGERS[0]!, "e".repeat(56)], MANAGERS, 2)).toThrow(/got 1/);
  });
});

describe.skipIf(!hasBundledBlueprint())("settle", () => {
  const real = new FundContract({
    provider: undefined as never,
    wallet: undefined as never,
    network: "preprod",
    payAsset: TUSDM_PREPROD,
    settings: { policyId: "1".repeat(56), tokenName: "73657474696e6773", address: SCRIPTS.address },
    managers: MANAGERS,
    threshold: 2,
  }).getScripts({ txHash: "0".repeat(64), outputIndex: 0 });
  const SETTINGS: UTxO = {
    input: { txHash: "9".repeat(64), outputIndex: 0 },
    output: { address: real.address, amount: [{ unit: "lovelace", quantity: "2000000" }] },
  };
  const position: [string, bigint] = ["6".repeat(56), 6_000_000n];
  const other: [string, bigint] = ["7".repeat(56), 3_000_000n];
  type Part = {
    kind: string;
    label?: string;
    output?: { amount: { multiasset?: Record<string, Record<string, string>> }; plutus_data?: { value: { hex: string } } };
  };

  it("adds the proceeds to cash, closes only that position, and requires the signers", () => {
    const state = utxo(0, { lovelace: 2_000_000n, [real.fundUnit]: 1n, [UNIT]: 4_000_000n }, 10_000_000n, real.address, [
      position,
      other,
    ]);
    const fund = fundStateOf([state], real, TUSDM_PREPROD)!;
    const parts = settleParts(fund, TUSDM_PREPROD, position[0], 5_000_000n, MANAGERS.slice(0, 2), 4310, SETTINGS);
    const flat = (parts as unknown[]).flat(3) as Part[];
    expect(flat.find((p) => p.label === "fundState")?.kind).toBe("spend");
    expect(flat.find((p) => p.label === "settings")?.kind).toBe("referenceInput");
    expect(flat.filter((p) => p.kind === "guard")).toHaveLength(2);
    const next = flat.find((p) => p.label === "fund")!;
    expect(BigInt(next.output!.amount.multiasset![UNIT.slice(0, 56)]![UNIT.slice(56)]!)).toBe(9_000_000n);
    expect(decodeFundDatum(next.output!.plutus_data!.value.hex)).toEqual({ shares: 10_000_000n, positions: [other] });
  });
});
