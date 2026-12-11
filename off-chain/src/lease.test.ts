import { pubKeyAddress, scriptAddress, serializeAddressObj, serializeData } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
import {
  ADA,
  decodeLeaseDatum,
  encodeLeaseDatum,
  equityShare,
  LeaseContract,
  payUnit,
  TUSDM_PREPROD,
  validateTerms,
  type LeaseDatum,
  type PayAsset,
} from "./lease.js";
import { settingsRefFor } from "./settings.js";

const bundled = hasBundledBlueprint();

const ZERO_HASH = "0".repeat(64);
const SEED = { txHash: ZERO_HASH, outputIndex: 0 };

const RESIDENT = serializeAddressObj(pubKeyAddress("a".repeat(56), "d".repeat(56)), 0);
const OPERATOR = serializeAddressObj(pubKeyAddress("b".repeat(56)), 0);
const TREASURY = serializeAddressObj(pubKeyAddress("c".repeat(56)), 0);
const FUND = serializeAddressObj(scriptAddress("5".repeat(56)), 0);

const DATUM: LeaseDatum = {
  resident: RESIDENT,
  operator: "b".repeat(56),
  treasury: TREASURY,
  installment: 1_000_000n,
  equityBps: 2500n,
  equityTarget: 500_000n,
  paid: 3n,
  equity: 750_000n,
};

const TERMS = {
  installment: 1_000_000n,
  equityBps: 2500n,
  equityTarget: 500_000n,
  residentAddress: RESIDENT,
  operatorAddress: OPERATOR,
  treasuryAddress: TREASURY,
};

function offlineLease(settingsIndex = 0, payAsset: PayAsset = ADA): LeaseContract {
  const settings = settingsRefFor(
    {
      seedUtxo: { txHash: ZERO_HASH, outputIndex: settingsIndex },
      authKeyHash: "0".repeat(56),
      applyDelay: 0,
    },
    0,
  );
  return new LeaseContract({
    // Pure derivation does not touch these; cast for the offline test.
    provider: undefined as never,
    wallet: undefined as never,
    network: "preprod",
    settings,
    payAsset,
  });
}

const roundTrip = (d: LeaseDatum): LeaseDatum =>
  decodeLeaseDatum(serializeData(encodeLeaseDatum(d), "Mesh"), 0);

describe("payment asset", () => {
  it("maps ADA to lovelace and tUSDM to its preprod unit", () => {
    expect(payUnit(ADA)).toBe("lovelace");
    expect(payUnit(TUSDM_PREPROD)).toBe(
      "e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9" + "0014df10745553444d",
    );
  });
});

describe("lease datum", () => {
  it("splits an installment like the validator (integer division)", () => {
    expect(equityShare(DATUM)).toBe(250_000n);
    expect(equityShare({ ...DATUM, installment: 3n, equityBps: 5000n })).toBe(1n);
  });

  it("round-trips a base address", () => {
    expect(roundTrip(DATUM)).toEqual(DATUM);
  });

  it("round-trips a script treasury", () => {
    const d = { ...DATUM, treasury: FUND };
    expect(roundTrip(d)).toEqual(d);
  });

  it("rejects terms the validator would refuse at Open", () => {
    expect(() => validateTerms(TERMS)).not.toThrow();
    expect(() => validateTerms({ ...TERMS, installment: 0n })).toThrow(/installment/);
    expect(() => validateTerms({ ...TERMS, equityBps: 10000n })).toThrow(/equityBps/);
    expect(() => validateTerms({ ...TERMS, equityBps: 0n })).toThrow(/equityBps/);
    expect(() => validateTerms({ ...TERMS, equityTarget: 0n })).toThrow(/equityTarget/);
    // 1 unit at 25% rounds the equity share down to zero.
    expect(() => validateTerms({ ...TERMS, installment: 1n })).toThrow(/equity share/);
  });

  it("rejects a script resident", () => {
    expect(() => validateTerms({ ...TERMS, residentAddress: FUND })).toThrow(
      /resident must be a key address/,
    );
  });

  it("accepts a script treasury (future investor fund)", () => {
    expect(() => validateTerms({ ...TERMS, treasuryAddress: FUND })).not.toThrow();
  });
});

describe("lease scripts", () => {
  it.runIf(bundled)("derives one policy and script address per seed", () => {
    const a = offlineLease().getScripts(SEED);
    expect(a.policyId).toMatch(/^[0-9a-f]{56}$/);
    expect(a.address.startsWith("addr_test")).toBe(true);
    expect(a.leaseUnit).toBe(a.policyId + "6c65617365"); // "lease"
    expect(a.equityUnit).toBe(a.policyId + "657175697479"); // "equity"

    const b = offlineLease().getScripts({ ...SEED, outputIndex: 1 });
    expect(b.policyId).not.toBe(a.policyId);
  });

  it.runIf(bundled)("binds the lease to its Settings instance", () => {
    expect(offlineLease(1).getScripts(SEED).policyId).not.toBe(
      offlineLease(0).getScripts(SEED).policyId,
    );
  });

  it.runIf(bundled)("binds the lease to its payment asset", () => {
    expect(offlineLease(0, TUSDM_PREPROD).getScripts(SEED).policyId).not.toBe(
      offlineLease(0, ADA).getScripts(SEED).policyId,
    );
  });
});
