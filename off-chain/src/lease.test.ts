import { minCoin, pubKeyAddress, scriptAddress, serializeAddressObj, serializeData } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
import type { UTxO } from "@meshsdk/core";

import {
  ADA,
  completeParts,
  deployParts,
  decodeLeaseDatum,
  defaultParts,
  exitParts,
  payParts,
  encodeLeaseDatum,
  equityShare,
  LeaseContract,
  parseSeed,
  requireSigner,
  payAssetFromEnv,
  payUnit,
  TUSDM_PREPROD,
  validateTerms,
  type LeaseDatum,
  type LeaseState,
  type PayAsset,
} from "./lease.js";
import { settingsRefFor } from "./settings.js";
import { decodeFundDatum, encodeFundDatum, FundContract } from "./fund.js";

const MANAGERS = ["d1".repeat(28), "d2".repeat(28), "d3".repeat(28)];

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
  period: 2_592_000_000n,
  due: 1_800_000_000_000n,
  seller: OPERATOR,
  principal: 0n,
};

const TERMS = {
  installment: 1_000_000n,
  equityBps: 2500n,
  equityTarget: 500_000n,
  period: 2_592_000_000n,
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
    expect(() => validateTerms({ ...TERMS, period: 0n })).toThrow(/period/);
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

// ---------------------------- transaction parts ------------------------------

type OutPart = {
  kind: string;
  label?: string;
  output: {
    address: string;
    amount: { coin?: bigint | string; multiasset?: Record<string, Record<string, string>> };
    plutus_data?: { value: { hex: string } };
  };
};

const COINS_PER_UTXO_SIZE = 4310;
const TUSDM = payUnit(TUSDM_PREPROD);

function outputs(parts: unknown): OutPart[] {
  return (parts as unknown[]).flat(3).filter((p) => (p as OutPart).kind === "output") as OutPart[];
}

function out(parts: unknown, label: string): OutPart {
  const o = outputs(parts).find((p) => p.label === label);
  if (!o) throw new Error(`no output ${label}`);
  return o;
}

function qty(o: OutPart, unit: string): bigint {
  if (unit === "lovelace") return BigInt(o.output.amount.coin ?? 0);
  const policy = unit.slice(0, 56);
  return BigInt(o.output.amount.multiasset?.[policy]?.[unit.slice(56)] ?? 0);
}

function leaseState(payAsset: PayAsset, d: LeaseDatum): LeaseState {
  const scripts = offlineLease(0, payAsset).getScripts(SEED);
  const escrow =
    payAsset === ADA
      ? [{ unit: "lovelace", quantity: String(2_000_000n + d.equity) }]
      : [
          { unit: "lovelace", quantity: "2000000" },
          { unit: TUSDM, quantity: String(d.equity) },
        ];
  const utxo: UTxO = {
    input: { txHash: "1".repeat(64), outputIndex: 0 },
    output: {
      address: scripts.address,
      amount: [...escrow, { unit: scripts.leaseUnit, quantity: "1" }],
      plutusData: serializeData(encodeLeaseDatum(d), "Mesh"),
    },
  };
  return { utxo, datum: d, scripts };
}

const SETTINGS_UTXO: UTxO = {
  input: { txHash: "9".repeat(64), outputIndex: 0 },
  output: { address: TREASURY, amount: [{ unit: "lovelace", quantity: "2000000" }] },
};

const OPEN = { ...DATUM, paid: 0n, equity: 0n };
// A validity lower bound before DATUM.due.
const NOW = Number(DATUM.due) - 60_000;

type AnyPart = { kind: string; label?: string; utxo?: UTxO; from?: number; redeemer?: unknown };
const allParts = (parts: unknown): AnyPart[] => (parts as unknown[]).flat(3) as AnyPart[];

describe.runIf(bundled)("lease transaction parts", () => {
  it("pay keeps lovelace and adds e tUSDM", () => {
    const parts = payParts(leaseState(TUSDM_PREPROD, OPEN), TUSDM_PREPROD, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW });
    const lease = out(parts, "lease");
    expect(qty(lease, "lovelace")).toBeGreaterThanOrEqual(2_000_000n);
    expect(qty(lease, TUSDM)).toBe(250_000n);
  });

  it("pay tops a tUSDM escrow up to min-UTxO when the new asset raises it", () => {
    const state = leaseState(TUSDM_PREPROD, OPEN);
    // Escrow as opened: only the minimum lovelace for NFT + datum, no tUSDM yet.
    const opened: LeaseState = {
      ...state,
      utxo: {
        ...state.utxo,
        output: {
          ...state.utxo.output,
          amount: [{ unit: "lovelace", quantity: "1000000" }, { unit: state.scripts.leaseUnit, quantity: "1" }],
        },
      },
    };
    const lease = out(payParts(opened, TUSDM_PREPROD, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW }), "lease");
    expect(qty(lease, "lovelace")).toBe(BigInt(minCoin(lease, { coinsPerUtxoSize: COINS_PER_UTXO_SIZE })));
    expect(qty(lease, TUSDM)).toBe(250_000n);
  });

  it("pay advances due by one period and keeps the other terms", () => {
    const lease = out(payParts(leaseState(ADA, OPEN), ADA, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW }), "lease");
    const next = decodeLeaseDatum(lease.output.plutus_data!.value.hex, 0);
    expect(next).toEqual({ ...OPEN, paid: 1n, equity: 250_000n, due: OPEN.due + OPEN.period });
  });

  it("pay adds e lovelace to an ADA escrow", () => {
    const parts = payParts(leaseState(ADA, OPEN), ADA, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW });
    expect(qty(out(parts, "lease"), "lovelace")).toBe(2_250_000n);
  });

  it("pay sends rent to the exact treasury address with the out-ref tag", () => {
    const parts = payParts(leaseState(TUSDM_PREPROD, OPEN), TUSDM_PREPROD, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW });
    const rent = out(parts, "rent");
    expect(rent.output.address).toBe(TREASURY);
    expect(qty(rent, TUSDM)).toBe(750_000n);
    // Constr 0 [bytes(txHash), 0]
    expect(rent.output.plutus_data?.value.hex).toBe(serializeData({ alternative: 0, fields: ["1".repeat(64), 0] }, "Mesh"));
  });

  it("pay sends equity tokens to the exact resident address", () => {
    const state = leaseState(TUSDM_PREPROD, OPEN);
    const eq = out(payParts(state, TUSDM_PREPROD, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW }), "equityToResident");
    expect(eq.output.address).toBe(RESIDENT);
    expect(qty(eq, state.scripts.equityUnit)).toBe(250_000n);
  });

  it("pay pads an ADA rent below min-UTxO", () => {
    const small = { ...OPEN, installment: 400_000n };
    const rent = out(payParts(leaseState(ADA, small), ADA, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW }), "rent");
    expect(qty(rent, "lovelace")).toBeGreaterThan(300_000n);
  });

  it("pay rejects at target", () => {
    const done = { ...DATUM, equity: 500_000n };
    expect(() => payParts(leaseState(ADA, done), ADA, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW })).toThrow(/Equity target reached/);
  });

  it("complete rejects below target", () => {
    expect(() => completeParts(leaseState(ADA, { ...DATUM, equity: 250_000n }), SETTINGS_UTXO)).toThrow(/has not reached the target/);
  });

  it("complete releases the whole escrow to the treasury with the out-ref tag", () => {
    const d = { ...DATUM, equity: 500_000n };
    const escrow = out(completeParts(leaseState(TUSDM_PREPROD, d), SETTINGS_UTXO), "escrow");
    expect(escrow.output.address).toBe(TREASURY);
    expect(qty(escrow, TUSDM)).toBe(500_000n);
    expect(qty(escrow, "lovelace")).toBe(2_000_000n);
    expect(escrow.output.plutus_data?.value.hex).toBe(serializeData({ alternative: 0, fields: ["1".repeat(64), 0] }, "Mesh"));
  });

  it("exit rejects missing equity", () => {
    expect(() => exitParts(leaseState(ADA, DATUM), 1n)).toThrow(/needs all 750000 equity tokens/);
  });

  it("exit returns the full escrow to the resident address with the out-ref tag", () => {
    const escrow = out(exitParts(leaseState(TUSDM_PREPROD, DATUM), 750_000n), "escrow");
    expect(escrow.output.address).toBe(RESIDENT);
    expect(qty(escrow, TUSDM)).toBe(750_000n);
    expect(qty(escrow, "lovelace")).toBe(2_000_000n);
    expect(escrow.output.plutus_data?.value.hex).toBe(serializeData({ alternative: 0, fields: ["1".repeat(64), 0] }, "Mesh"));
  });
});

describe("CLI inputs", () => {
  const hash = "ab".repeat(32);

  it("parseSeed reads txhash#index", () => {
    expect(parseSeed(`${hash}#1`)).toEqual({ txHash: hash, outputIndex: 1 });
  });

  it("parseSeed rejects anything else", () => {
    for (const bad of [hash, `${hash}#`, `${hash}#-1`, `${hash}#1.5`, `abc#0`]) {
      expect(() => parseSeed(bad)).toThrow("seed must be <txhash>#<index>");
    }
  });

  it("payAssetFromEnv defaults to ADA on a devnet and tUSDM elsewhere", () => {
    expect(payAssetFromEnv({ INDEXER_URL: "http://localhost:8080" })).toEqual(ADA);
    expect(payAssetFromEnv({})).toEqual(TUSDM_PREPROD);
    expect(payAssetFromEnv({ INDEXER_URL: "  " })).toEqual(TUSDM_PREPROD);
  });

  it("payAssetFromEnv honours PAY_ASSET and rejects unknown values", () => {
    expect(payAssetFromEnv({ PAY_ASSET: "tusdm", INDEXER_URL: "x" })).toEqual(TUSDM_PREPROD);
    expect(payAssetFromEnv({ PAY_ASSET: "ada" })).toEqual(ADA);
    expect(() => payAssetFromEnv({ PAY_ASSET: "usdt" })).toThrow('PAY_ASSET must be "ada" or "tusdm"');
  });
});

describe("requireSigner", () => {
  it("passes when a signing wallet holds the required payment key", () => {
    expect(() => requireSigner(RESIDENT, [TREASURY, RESIDENT], "resident")).not.toThrow();
  });

  it("fails before submit when no signing wallet holds the key", () => {
    expect(() => requireSigner(RESIDENT, [TREASURY], "resident")).toThrow(
      "resident must sign, but no signing wallet holds the payment key of",
    );
  });
});

describe.runIf(bundled)("lease default parts", () => {
  it("default rejects before the installment is overdue", () => {
    expect(() => defaultParts(leaseState(ADA, DATUM), Number(DATUM.due))).toThrow(/not overdue yet/);
  });

  it("default burns the lease NFT, starts after due and needs the operator", () => {
    const parts = (defaultParts(leaseState(ADA, DATUM), Number(DATUM.due) + 60_000) as unknown[]).flat(3) as Array<
      Record<string, unknown>
    >;
    const validity = parts.find((p) => p.kind === "validity");
    expect(validity?.from).toBeGreaterThan(Number(DATUM.due));
    const guard = parts.find((p) => p.kind === "guard") as { witness?: unknown } | undefined;
    expect(JSON.stringify(guard)).toContain(DATUM.operator);
    expect(JSON.stringify(guard)).not.toContain("a".repeat(56));
    const mint = parts.find((p) => p.kind === "mint");
    expect(JSON.stringify(mint, (_k, v) => (typeof v === "bigint" ? v.toString() : v))).toContain('"-1"');
  });

  it("default returns the full escrow to the resident address with the out-ref tag", () => {
    const escrow = out(defaultParts(leaseState(TUSDM_PREPROD, DATUM), Number(DATUM.due) + 60_000), "escrow");
    expect(escrow.output.address).toBe(RESIDENT);
    expect(qty(escrow, TUSDM)).toBe(750_000n);
    expect(qty(escrow, "lovelace")).toBe(2_000_000n);
    expect(escrow.output.plutus_data?.value.hex).toBe(serializeData({ alternative: 0, fields: ["1".repeat(64), 0] }, "Mesh"));
  });
});

describe.runIf(bundled)("lease pays into a fund treasury", () => {
  const realFund = new FundContract({
    provider: undefined as never,
    wallet: undefined as never,
    network: "preprod",
    payAsset: TUSDM_PREPROD,
    settings: settingsRefFor({ seedUtxo: SEED, authKeyHash: "0".repeat(56), applyDelay: 0 }, 0),
    managers: MANAGERS,
    threshold: 2,
  }).getScripts(SEED);
  const FUND_ADDR = realFund.address;
  const FUND_UNIT = realFund.fundUnit;
  const fundState = (lovelace: bigint, tusdm?: bigint, positions: [string, bigint][] = []): UTxO => ({
    input: { txHash: "7".repeat(64), outputIndex: 2 },
    output: {
      address: FUND_ADDR,
      amount: [
        { unit: "lovelace", quantity: String(lovelace) },
        { unit: FUND_UNIT, quantity: "1" },
        ...(tusdm === undefined ? [] : [{ unit: TUSDM, quantity: String(tusdm) }]),
      ],
      plutusData: serializeData(encodeFundDatum({ shares: 40n, positions }), "Mesh"),
    },
  });
  const toFund = { ...OPEN, treasury: FUND_ADDR };

  it("pay rejects a validity start at or after due", () => {
    expect(() =>
      payParts(leaseState(ADA, OPEN), ADA, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: Number(OPEN.due) }),
    ).toThrow(/overdue/);
  });

  it("pay starts its validity at now", () => {
    const parts = allParts(payParts(leaseState(ADA, OPEN), ADA, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW }));
    expect(parts.find((p) => p.kind === "validity")?.from).toBe(NOW);
  });

  it("pay spends the fund state and grows it by exactly the rent, with no tagged rent output", () => {
    const fund = { state: fundState(2_000_000n, 40_000_000n), script: realFund.script };
    const parts = payParts(leaseState(TUSDM_PREPROD, toFund), TUSDM_PREPROD, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, {
      now: NOW,
      fund,
    });
    expect(allParts(parts).some((p) => p.label === "fundState" && p.kind === "spend")).toBe(true);
    expect(outputs(parts).some((o) => o.label === "rent")).toBe(false);
    const grown = out(parts, "fund");
    expect(grown.output.address).toBe(FUND_ADDR);
    expect(qty(grown, TUSDM)).toBe(40_750_000n);
    expect(qty(grown, FUND_UNIT)).toBe(1n);
    expect(qty(grown, "lovelace")).toBeGreaterThanOrEqual(2_000_000n);
    expect(grown.output.plutus_data?.value.hex).toBe(fund.state.output.plutusData);
  });

  it("pay grows an ADA fund's lovelace by exactly the rent", () => {
    const fund = { state: fundState(10_000_000n), script: realFund.script };
    const parts = payParts(leaseState(ADA, toFund), ADA, SETTINGS_UTXO, COINS_PER_UTXO_SIZE, { now: NOW, fund });
    expect(qty(out(parts, "fund"), "lovelace")).toBe(10_750_000n);
  });

  it("complete grows the fund state by the whole escrow's payment asset", () => {
    const fund = { state: fundState(2_000_000n, 40_000_000n), script: realFund.script };
    const d = { ...toFund, equity: 500_000n };
    const parts = completeParts(leaseState(TUSDM_PREPROD, d), SETTINGS_UTXO, {
      fund,
      payAsset: TUSDM_PREPROD,
      coinsPerUtxoSize: COINS_PER_UTXO_SIZE,
    });
    expect(outputs(parts).some((o) => o.label === "escrow")).toBe(false);
    expect(qty(out(parts, "fund"), TUSDM)).toBe(40_500_000n);
  });

  it("complete closes the lease's position and keeps the others", () => {
    const leaseHash = leaseState(TUSDM_PREPROD, toFund).scripts.policyId;
    const other: [string, bigint] = ["7".repeat(56), 3_000_000n];
    const fund = {
      state: fundState(2_000_000n, 40_000_000n, [[leaseHash, 6_000_000n], other]),
      script: realFund.script,
    };
    const parts = completeParts(leaseState(TUSDM_PREPROD, { ...toFund, equity: 500_000n }), SETTINGS_UTXO, {
      fund,
      payAsset: TUSDM_PREPROD,
      coinsPerUtxoSize: COINS_PER_UTXO_SIZE,
    });
    expect(decodeFundDatum(out(parts, "fund").output.plutus_data!.value.hex)).toEqual({ shares: 40n, positions: [other] });
  });

  describe("deploy (the fund finances the home at Open)", () => {
    const LEASE_HASH = "6".repeat(56);
    const SELLER = serializeAddressObj(pubKeyAddress("5e".repeat(28)), 0);
    const financed = { seller: SELLER, principal: 6_000_000n };
    const deploy = (state: UTxO, signers = MANAGERS.slice(0, 2)) =>
      deployParts({ state, script: realFund.script }, TUSDM, financed, LEASE_HASH, signers, COINS_PER_UTXO_SIZE, SETTINGS_UTXO);

    it("pays the seller exactly the principal from cash and records the position", () => {
      const parts = deploy(fundState(2_000_000n, 10_000_000n));
      expect(allParts(parts).find((p) => p.label === "fundState")?.kind).toBe("spend");
      expect(allParts(parts).find((p) => p.label === "settings")?.kind).toBe("referenceInput");
      const state = out(parts, "fund");
      expect(qty(state, TUSDM)).toBe(4_000_000n);
      expect(qty(state, "lovelace")).toBeGreaterThanOrEqual(2_000_000n);
      expect(decodeFundDatum(state.output.plutus_data!.value.hex)).toEqual({
        shares: 40n,
        positions: [[LEASE_HASH, 6_000_000n]],
      });
      const seller = out(parts, "seller");
      expect(seller.output.address).toBe(SELLER);
      expect(qty(seller, TUSDM)).toBe(6_000_000n);
    });

    it("refuses when the fund's cash is short of the principal", () => {
      expect(() => deploy(fundState(2_000_000n, 5_999_999n))).toThrow(/less than the principal/);
    });

    it("refuses a lease the fund already financed", () => {
      expect(() => deploy(fundState(2_000_000n, 10_000_000n, [[LEASE_HASH, 1n]]))).toThrow(/already financed/);
    });

    it("refuses without manager signatures", () => {
      expect(() => deploy(fundState(2_000_000n, 10_000_000n), [])).toThrow(/managers/);
    });

    it("validateTerms refuses a financed lease without a fund treasury or seller", () => {
      expect(() => validateTerms({ ...TERMS, principal: 1n, sellerAddress: SELLER, managerSigners: MANAGERS })).toThrow(
        /fund treasury/,
      );
      expect(() =>
        validateTerms({ ...TERMS, treasuryAddress: FUND_ADDR, principal: 1n, managerSigners: MANAGERS }),
      ).toThrow(/seller/);
      expect(() => validateTerms({ ...TERMS, principal: -1n })).toThrow(/principal/);
    });
  });
});
