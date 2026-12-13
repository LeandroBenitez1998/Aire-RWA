import {
  applyParamsToScript,
  builtinByteString,
  BuiltTx,
  deserializeAddress,
  deserializeDatum,
  guard,
  mConStr0,
  mConStr1,
  mConStr,
  mConStr2,
  mint,
  NetworkInput,
  output,
  outputReference,
  referenceInput,
  resolveScriptHash,
  serializeAddressObj,
  spend,
  stringToHex,
  TxBuilder,
  TxWallet,
  UTxO,
  minCoin,
  toMeshUtxo,
  validity,
} from "@meshsdk/core";
import type { Data, PubKeyAddress, ScriptAddress } from "@meshsdk/core";

import {
  findSettingsUtxo,
  findValidator,
  GiftCardProvider,
  LANGUAGE_VERSION,
  SeedUtxo,
  SettingsRef,
  bundledBlueprint,
} from "./contract.js";
import { decodeFundDatum, DEPLOY, encodeFundDatum, FLOW, withoutPosition, type FundDatum } from "./fund-datum.js";
import { chainTime } from "./settings.js";

// Off-chain bindings for the rent-to-own `lease` validator
// (spec/rent-to-own.md, on-chain/validators/lease.ak). One parameterised
// script per lease: its hash is the policy of the `lease` thread NFT and the
// `equity` tokens, and the script address of the escrow UTxO. A lease is
// identified by its seed UTxO.

export const LEASE_TOKEN = stringToHex("lease");
export const EQUITY_TOKEN = stringToHex("equity");
/** Asset name of the investor fund's thread NFT (on-chain `aire.fund_name`). */
export const FUND_TOKEN = stringToHex("fund");

const BPS = 10_000n;

/** The asset installments are paid in. ADA is `("", "")`. */
export type PayAsset = { policyId: string; assetName: string };

export const ADA: PayAsset = { policyId: "", assetName: "" };

/** tUSDM on preprod (source: `USDM_PREPROD_ASSET` in `@x402/cardano`). */
export const TUSDM_PREPROD: PayAsset = {
  policyId: "e675b46e4d2242c991a8932a99db3044e80515ae14b4c4ccf6b3f4c9",
  assetName: "0014df10745553444d",
};

/** Mesh asset unit of a payment asset. */
export function payUnit(a: PayAsset): string {
  return a.policyId === "" ? "lovelace" : a.policyId + a.assetName;
}

/**
 * Payment asset for the CLI: `PAY_ASSET` (`ada` | `tusdm`), else ADA on a
 * local devnet (no tUSDM there) and tUSDM on a public network.
 */
export function payAssetFromEnv(env: Record<string, string | undefined> = process.env): PayAsset {
  const choice = env.PAY_ASSET?.trim() || ((env.INDEXER_URL ?? "").trim() ? "ada" : "tusdm");
  if (choice === "ada") return ADA;
  if (choice === "tusdm") return TUSDM_PREPROD;
  throw new Error(`PAY_ASSET must be "ada" or "tusdm", got "${choice}"`);
}

/** A lease id as printed by the CLI: `<txhash>#<index>` of its seed UTxO. */
export function parseSeed(text: string): SeedUtxo {
  const m = /^([0-9a-f]{64})#(\d+)$/i.exec(text.trim());
  if (m === null) throw new Error(`seed must be <txhash>#<index>, got "${text}"`);
  return { txHash: m[1]!.toLowerCase(), outputIndex: Number(m[2]) };
}

/**
 * Mirror of the on-chain `LeaseDatum`: `resident` and `treasury` are bech32
 * addresses, `operator` a key-hash hex, amounts in base units of the payment
 * asset.
 */
export type LeaseDatum = {
  resident: string;
  operator: string;
  treasury: string;
  installment: bigint;
  equityBps: bigint;
  equityTarget: bigint;
  paid: bigint;
  equity: bigint;
  /** Milliseconds between installments. */
  period: bigint;
  /** POSIX ms by which the next installment is due; after it the operator may Default. */
  due: bigint;
  /** Who sells the home; a fund Deploy pays `principal` here. */
  seller: string;
  /** What the fund paid for the home (0: not financed by the fund). */
  principal: bigint;
};

/** The fixed terms chosen at Open; `paid` and `equity` start at zero, `due` at open + `period`. */
export type LeaseTerms = Pick<LeaseDatum, "installment" | "equityBps" | "equityTarget" | "period">;

export type LeaseScripts = {
  script: string;
  policyId: string;
  /** Script address of the escrow UTxO. */
  address: string;
  /** Asset unit of the thread NFT. */
  leaseUnit: string;
  /** Asset unit of the equity tokens. */
  equityUnit: string;
};

/** A lease UTxO found on chain, with its decoded datum. */
export type LeaseState = { utxo: UTxO; datum: LeaseDatum; scripts: LeaseScripts };

// Constructor indices of the on-chain redeemers.
const OPEN = mConStr0([]);
const SETTLE = mConStr1([]);
const PAY = mConStr0([]);
const COMPLETE = mConStr1([]);
const EXIT = mConStr2([]);
const DEFAULT = mConStr(3, []);

/** Equity share of one installment, as `equity_share` computes it on chain. */
export function equityShare(d: Pick<LeaseDatum, "installment" | "equityBps">): bigint {
  return (d.installment * d.equityBps) / BPS;
}

export type OpenLeaseInput = LeaseTerms & {
  residentAddress: string;
  operatorAddress: string;
  treasuryAddress: string;
  /**
   * Fund financing (Deploy): the treasury fund pays `principal` to
   * `sellerAddress` in the same transaction. Omit (or 0) for a lease the fund
   * does not finance.
   */
  principal?: bigint;
  sellerAddress?: string;
  /** Manager key hashes that will sign the Deploy (at least the fund's threshold). */
  managerSigners?: string[];
};

const HASH = /^[0-9a-f]{56}$/;

/** Throw on terms the validator's `valid_terms` would reject at Open. */
export function validateTerms(t: OpenLeaseInput): void {
  const resident = deserializeAddress(t.residentAddress);
  if (!resident.pubKeyHash) throw new Error("resident must be a key address (it signs)");
  if (!HASH.test(resident.pubKeyHash)) throw new Error("resident key hash must be 28 bytes");
  if (!HASH.test(keyHashOf(t.operatorAddress))) throw new Error("operator key hash must be 28 bytes");
  const treasury = deserializeAddress(t.treasuryAddress);
  if (!HASH.test(treasury.pubKeyHash || treasury.scriptHash)) {
    throw new Error("treasury credential hash must be 28 bytes");
  }
  if (t.installment <= 0n) throw new Error("installment must be > 0 units");
  if (t.equityBps <= 0n || t.equityBps >= BPS) {
    throw new Error("equityBps must be between 1 and 9999");
  }
  if (t.equityTarget <= 0n) throw new Error("equityTarget must be > 0 units");
  if (t.period <= 0n) throw new Error("period must be > 0 ms");
  if (equityShare(t) <= 0n) {
    throw new Error("equity share of one installment rounds to 0: raise installment or equityBps");
  }
  const principal = t.principal ?? 0n;
  if (principal < 0n) throw new Error("principal must be >= 0 units");
  if (principal > 0n) {
    if (!treasury.scriptHash) throw new Error("only a fund treasury (script address) can finance a lease");
    if (t.sellerAddress === undefined) throw new Error("a financed lease needs the seller's address");
    if (!deserializeAddress(t.sellerAddress).pubKeyHash) throw new Error("the seller must be a key address");
    if ((t.managerSigners ?? []).length === 0) throw new Error("a financed lease needs the fund managers' signatures");
  }
}

/** On-chain `Address`: Constr 0 [payment credential, Option<Inline stake credential>]. */
function addressData(bech32: string): Data {
  const a = deserializeAddress(bech32);
  const payment = a.pubKeyHash ? mConStr0([a.pubKeyHash]) : mConStr1([a.scriptHash]);
  const stake = a.stakeCredentialHash
    ? mConStr0([mConStr0([mConStr0([a.stakeCredentialHash])])])
    : a.stakeScriptCredentialHash
      ? mConStr0([mConStr0([mConStr1([a.stakeScriptCredentialHash])])])
      : mConStr1([]);
  return mConStr0([payment, stake]);
}

export function encodeLeaseDatum(d: LeaseDatum): Data {
  return mConStr0([
    addressData(d.resident),
    d.operator,
    addressData(d.treasury),
    d.installment,
    d.equityBps,
    d.equityTarget,
    d.paid,
    d.equity,
    d.period,
    d.due,
    addressData(d.seller),
    d.principal,
  ]);
}

type DatumField = { bytes?: string; int?: number | bigint };

export function decodeLeaseDatum(cbor: string, networkId: 0 | 1): LeaseDatum {
  const { fields } = deserializeDatum<{ fields: DatumField[] }>(cbor);
  if (fields?.length !== 12) throw new Error("not a LeaseDatum");
  const bytes = (i: number): string => {
    const b = fields[i]!.bytes;
    if (b === undefined) throw new Error(`LeaseDatum field ${i} is not bytes`);
    return b;
  };
  const int = (i: number): bigint => {
    const n = fields[i]!.int;
    if (n === undefined) throw new Error(`LeaseDatum field ${i} is not an integer`);
    return BigInt(n);
  };
  const address = (i: number): string =>
    serializeAddressObj(fields[i] as unknown as PubKeyAddress | ScriptAddress, networkId);
  return {
    resident: address(0),
    operator: bytes(1),
    treasury: address(2),
    installment: int(3),
    equityBps: int(4),
    equityTarget: int(5),
    paid: int(6),
    equity: int(7),
    period: int(8),
    due: int(9),
    seller: address(10),
    principal: int(11),
  };
}

/** Required signers resident (payment key) + operator, once each when the same key. */
function signersOf(d: LeaseDatum) {
  return [...new Set([keyHashOf(d.resident), d.operator])].map((keyHash) =>
    guard.pubKey({ keyHash }),
  );
}

function keyHashOf(address: string): string {
  const { pubKeyHash } = deserializeAddress(address);
  if (!pubKeyHash) throw new Error(`${address} has no payment key (script address?)`);
  return pubKeyHash;
}

/**
 * Throw before submit when none of `signerAddresses` holds the payment key of
 * `required` (the node would reject the tx for a missing witness).
 */
export function requireSigner(required: string, signerAddresses: string[], role: string): void {
  const key = keyHashOf(required);
  if (!signerAddresses.some((a) => keyHashOf(a) === key)) {
    throw new Error(
      `${role} must sign, but no signing wallet holds the payment key of ${required}. ` +
        "Set RESIDENT_MNEMONIC to that wallet.",
    );
  }
}

export type LeaseContractInput = {
  provider: GiftCardProvider;
  network: NetworkInput;
  /** Pays fees, gets change, signs first. */
  wallet: TxWallet;
  /** The Settings instance that can pause payments and completion. */
  settings: SettingsRef;
  /** Installments, rent and escrow are denominated in this asset. */
  payAsset: PayAsset;
  /**
   * Compiled, parameterised script of the investor fund (`FundContract.getScripts(seed).script`).
   * Needed to Pay or Complete a lease whose treasury is that fund's address:
   * the same transaction spends the fund state and grows it.
   */
  fundScript?: string;
};

/** The fund state a lease grows when its treasury is the fund's script address. */
export type FundTreasury = { state: UTxO; script: string };

export class LeaseContract {
  private readonly provider: GiftCardProvider;
  private readonly wallet: TxWallet;
  private readonly settings: SettingsRef;
  private readonly payAsset: PayAsset;
  private readonly builder: TxBuilder;
  private readonly networkId: 0 | 1;
  private readonly fundScript: string | undefined;

  constructor(input: LeaseContractInput) {
    this.fundScript = input.fundScript;
    this.provider = input.provider;
    this.wallet = input.wallet;
    this.settings = input.settings;
    this.payAsset = input.payAsset;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    // ponytail: any non-mainnet input (preprod, preview, devnet) is testnet id 0.
    this.networkId = input.network === "mainnet" ? 1 : 0;
  }

  private compiledCode(): string {
    if (bundledBlueprint === null) {
      throw new Error(
        "No blueprint was bundled into this build. Run the on-chain `just build`, then the off-chain build.",
      );
    }
    return findValidator(bundledBlueprint, "lease.mint");
  }

  /** Parameterised script, policy id and escrow address of the lease seeded by `seed`. Pure. */
  getScripts(seed: SeedUtxo): LeaseScripts {
    const script = applyParamsToScript(
      this.compiledCode(),
      [
        outputReference(seed.txHash, seed.outputIndex),
        builtinByteString(this.payAsset.policyId),
        builtinByteString(this.payAsset.assetName),
        builtinByteString(this.settings.policyId),
        builtinByteString(this.settings.tokenName),
      ],
      "JSON",
    );
    const policyId = resolveScriptHash(script, LANGUAGE_VERSION);
    return {
      script,
      policyId,
      address: this.builder.scriptAddress({ code: script, version: LANGUAGE_VERSION }),
      leaseUnit: policyId + LEASE_TOKEN,
      equityUnit: policyId + EQUITY_TOKEN,
    };
  }

  private script(scripts: LeaseScripts) {
    return { code: scripts.script, version: LANGUAGE_VERSION };
  }

  private async settingsUtxo(): Promise<UTxO> {
    const utxo = await findSettingsUtxo(this.provider, this.settings);
    if (utxo === undefined) {
      throw new Error(
        `Settings UTxO not found at ${this.settings.address}. Launch it first (\`just settings-init\`).`,
      );
    }
    return utxo;
  }

  /** The open lease seeded by `seed`, or undefined once completed or exited. */
  findLease = async (seed: SeedUtxo): Promise<LeaseState | undefined> => {
    const scripts = this.getScripts(seed);
    const utxos = await this.provider.fetchAddressUTxOs(scripts.address, scripts.leaseUnit);
    const utxo = utxos.find((u) => u.output.plutusData !== undefined);
    if (utxo === undefined) return undefined;
    return { utxo, datum: decodeLeaseDatum(utxo.output.plutusData!, this.networkId), scripts };
  };

  private async requireLease(seed: SeedUtxo): Promise<LeaseState> {
    const lease = await this.findLease(seed);
    if (lease === undefined) {
      throw new Error(`No open lease for seed ${seed.txHash}#${seed.outputIndex}`);
    }
    return lease;
  }

  /**
   * Open a lease: spend one of the wallet's UTxOs as the seed, mint the thread
   * NFT and lock it with the initial datum. Resident and operator must both
   * sign: `built.sign({ signers: [residentWallet, operatorWallet] })`. Keep the
   * returned `seed`: it identifies the lease from now on.
   */
  open = async (input: OpenLeaseInput): Promise<{ built: BuiltTx; seed: SeedUtxo }> => {
    validateTerms(input);
    const { utxos } = await this.builder.readPayer(this.wallet);
    const seedUtxo = utxos[0];
    if (seedUtxo === undefined) throw new Error("No UTxOs found in wallet");
    const seed: SeedUtxo = { txHash: seedUtxo.txHash, outputIndex: seedUtxo.outputIndex };
    const scripts = this.getScripts(seed);
    const datum: LeaseDatum = {
      resident: input.residentAddress,
      operator: keyHashOf(input.operatorAddress),
      treasury: input.treasuryAddress,
      installment: input.installment,
      equityBps: input.equityBps,
      equityTarget: input.equityTarget,
      paid: 0n,
      equity: 0n,
      period: input.period,
      due: BigInt(Date.now()) + input.period,
      // Unfinanced leases name the operator; nothing is paid to it.
      seller: input.sellerAddress ?? input.operatorAddress,
      principal: input.principal ?? 0n,
    };
    const fund = datum.principal > 0n ? await this.fundTreasury(datum.treasury) : undefined;
    const deploy =
      fund === undefined
        ? []
        : deployParts(
            fund,
            payUnit(this.payAsset),
            datum,
            scripts.policyId,
            input.managerSigners ?? [],
            (await this.provider.fetchProtocolParameters(Number.NaN)).coinsPerUtxoSize,
            await this.settingsUtxo(),
          );

    const built = await this.builder.build(
      [
        spend.pubKey({ utxo: seedUtxo, label: "seed" }),
        mint.plutus({
          script: this.script(scripts),
          redeemer: { data: OPEN },
          assets: { [LEASE_TOKEN]: 1n },
          label: "openLease",
        }),
        // No lovelace: the output holds the minimum it needs (invariant 7: no other tokens).
        output({
          address: scripts.address,
          value: { [scripts.leaseUnit]: 1n },
          datum: { type: "inline", data: encodeLeaseDatum(datum) },
          label: "lease",
        }),
        signersOf(datum),
        ...deploy,
      ],
      { payer: this.wallet },
    );
    return { built, seed };
  };

  /**
   * Pay one installment: rent to the treasury (tagged with the lease out-ref),
   * the equity share into escrow, and the same amount of equity tokens to the
   * resident. Anyone may pay; the wallet funds it. Fails while paused.
   */
  pay = async (seed: SeedUtxo): Promise<BuiltTx> => {
    const state = await this.requireLease(seed);
    const { coinsPerUtxoSize } = await this.provider.fetchProtocolParameters(Number.NaN); // NaN = current epoch
    const parts = payParts(state, this.payAsset, await this.settingsUtxo(), coinsPerUtxoSize, {
      // The chain's time, so the lower bound never starts ahead of the node's slot.
      now: await chainTime(this.provider),
      fund: await this.fundTreasury(state.datum.treasury),
    });
    return this.builder.build(parts, { payer: this.wallet });
  };

  /**
   * The fund state to grow when `treasury` is a script address, else undefined
   * (a key treasury gets a tagged output). Throws when the fund script is
   * missing or is not the treasury's.
   */
  private async fundTreasury(treasury: string): Promise<FundTreasury | undefined> {
    const { scriptHash } = deserializeAddress(treasury);
    if (!scriptHash) return undefined;
    if (this.fundScript === undefined) {
      throw new Error(`The treasury ${treasury} is a script: pass the fund's script (fundScript / FUND_SEED) to pay into it`);
    }
    if (resolveScriptHash(this.fundScript, LANGUAGE_VERSION) !== scriptHash) {
      throw new Error(`fundScript does not hash to the treasury's script ${scriptHash}`);
    }
    const unit = scriptHash + FUND_TOKEN;
    const [state] = await this.provider.fetchAddressUTxOs(treasury, unit);
    if (state === undefined) throw new Error(`No fund state (${unit}) at ${treasury}`);
    return { state, script: this.fundScript };
  }

  /**
   * Complete a lease whose equity reached the target: burn the thread NFT and
   * release the escrow to the treasury (the deed transfer happens off chain).
   * Resident and operator sign; the equity tokens stay with the resident as
   * the ownership record. Fails while paused.
   */
  complete = async (seed: SeedUtxo): Promise<BuiltTx> => {
    const state = await this.requireLease(seed);
    const fund = await this.fundTreasury(state.datum.treasury);
    const { coinsPerUtxoSize } = await this.provider.fetchProtocolParameters(Number.NaN);
    const parts = completeParts(
      state,
      await this.settingsUtxo(),
      fund && { fund, payAsset: this.payAsset, coinsPerUtxoSize },
    );
    return this.builder.build(parts, { payer: this.wallet });
  };

  /**
   * Leave early: burn the thread NFT and every equity token, and take the
   * escrow back. Needs only the resident's signature and works while paused
   * (savings are never trapped). The wallet must be the resident's and hold
   * all `equity` tokens.
   */
  exit = async (seed: SeedUtxo): Promise<BuiltTx> => {
    const state = await this.requireLease(seed);
    const { utxos } = await this.builder.readPayer(this.wallet);
    const held = utxos.reduce((sum, u) => sum + quantityOf(toMeshUtxo(u), state.scripts.equityUnit), 0n);
    return this.builder.build(exitParts(state, held), { payer: this.wallet });
  };

  /**
   * Close a lease whose installment is overdue: burn the thread NFT and send
   * the escrow back to the resident. The operator signs; works while paused.
   * The equity tokens stay with the resident as the record of what was paid.
   */
  default = async (seed: SeedUtxo): Promise<BuiltTx> => {
    return this.builder.build(defaultParts(await this.requireLease(seed), Date.now()), {
      payer: this.wallet,
    });
  };
}

// ------------------------- transaction parts (pure) ---------------------------

function quantityOf(utxo: UTxO, unit: string): bigint {
  return BigInt(utxo.output.amount.find((a) => a.unit === unit)?.quantity ?? "0");
}

function valueOf(utxo: UTxO): Record<string, bigint> {
  return Object.fromEntries(utxo.output.amount.map((a) => [a.unit, BigInt(a.quantity)]));
}

/** The escrow value without the thread NFT, as released by Complete / Exit. */
function escrowOf({ utxo, scripts }: LeaseState): Record<string, bigint> {
  const { [scripts.leaseUnit]: _nft, ...escrow } = valueOf(utxo);
  return escrow;
}

/** Anti double-satisfaction tag: the spent lease out-ref (invariant 6). */
function tagOf({ utxo }: LeaseState) {
  return { type: "inline" as const, data: mConStr0([utxo.input.txHash, utxo.input.outputIndex]) };
}

function leaseScript(scripts: LeaseScripts) {
  return { code: scripts.script, version: LANGUAGE_VERSION };
}

/**
 * Spend the fund state and recreate it at the same address with `amount` more
 * of the payment asset: how rent and escrow reach a fund treasury
 * (spec/fund.md). On a Pay the datum is copied byte for byte; on a Complete
 * (`closing`, the lease's script hash) that lease's position is removed.
 * Lovelace only grows (a larger token quantity can raise min-UTxO); in an ADA
 * fund the payment asset is the lovelace.
 */
function growFundParts(
  fund: FundTreasury,
  unit: string,
  amount: bigint,
  coinsPerUtxoSize: number,
  closing?: string,
) {
  const value = valueOf(fund.state);
  const grownValue = { ...value, [unit]: (value[unit] ?? 0n) + amount };
  const content = fund.state.output.plutusData!;
  const data =
    closing === undefined
      ? { type: "CBOR" as const, content }
      : encodeFundDatum(withoutPosition(decodeFundDatum(content), closing));
  const statePart = (v: Record<string, bigint>) =>
    output({
      address: fund.state.output.address,
      value: v,
      datum: { type: "inline", data },
      label: "fund",
    });
  const lovelace =
    unit === "lovelace"
      ? grownValue.lovelace!
      : maxOf(grownValue.lovelace ?? 0n, minCoin(statePart(grownValue), { coinsPerUtxoSize }));
  return [
    spend.plutus({
      utxo: fund.state,
      script: { code: fund.script, version: LANGUAGE_VERSION },
      redeemer: { data: FLOW },
      label: "fundState",
    }),
    statePart({ ...grownValue, lovelace }),
  ];
}

/**
 * Parts of a Deploy, added to the lease's Open: the fund state pays
 * `principal` to `seller` from its cash and records the position
 * `(leaseHash, principal)`. Managers sign; Settings is read (fails while
 * paused). Lovelace of a token fund never falls; in an ADA fund it is the cash.
 */
export function deployParts(
  fund: FundTreasury,
  unit: string,
  lease: Pick<LeaseDatum, "seller" | "principal">,
  leaseHash: string,
  managerSigners: string[],
  coinsPerUtxoSize: number,
  settingsUtxo: UTxO,
) {
  const { principal, seller } = lease;
  if (principal <= 0n) throw new Error("a Deploy needs principal > 0");
  if (managerSigners.length === 0) throw new Error("a Deploy needs the fund managers' signatures");
  const value = valueOf(fund.state);
  const cash = value[unit] ?? 0n;
  if (cash < principal) throw new Error(`the fund has ${cash} in cash, less than the principal ${principal}`);
  const before: FundDatum = decodeFundDatum(fund.state.output.plutusData!);
  if (before.positions.some(([key]) => key === leaseHash)) throw new Error(`the fund already financed lease ${leaseHash}`);
  const after: FundDatum = { ...before, positions: [[leaseHash, principal], ...before.positions] };
  const spentValue = { ...value, [unit]: cash - principal };
  const statePart = (v: Record<string, bigint>) =>
    output({
      address: fund.state.output.address,
      value: v,
      datum: { type: "inline", data: encodeFundDatum(after) },
      label: "fund",
    });
  return [
    spend.plutus({
      utxo: fund.state,
      script: { code: fund.script, version: LANGUAGE_VERSION },
      redeemer: { data: DEPLOY },
      label: "fundState",
    }),
    statePart(
      unit === "lovelace"
        ? spentValue
        : // The datum grew: lovelace never falls, and rises if min-UTxO needs it.
          { ...spentValue, lovelace: maxOf(value.lovelace ?? 0n, minCoin(statePart(spentValue), { coinsPerUtxoSize })) },
    ),
    output({ address: seller, value: { [unit]: principal }, label: "seller" }),
    referenceInput({ utxo: settingsUtxo, label: "settings" }),
    [...new Set(managerSigners)].map((keyHash) => guard.pubKey({ keyHash })),
  ];
}

/**
 * Parts of a `Pay` transaction. `now` (POSIX ms) is the validity lower bound
 * and must be before `due`. With `fund`, the treasury is the fund's script:
 * the rent grows its state in this same transaction.
 */
export function payParts(
  state: LeaseState,
  payAsset: PayAsset,
  settingsUtxo: UTxO,
  coinsPerUtxoSize: number,
  { now, fund }: { now: number; fund?: FundTreasury },
) {
  const { utxo, datum, scripts } = state;
  if (datum.equity >= datum.equityTarget) {
    throw new Error("Equity target reached: complete the lease instead of paying");
  }
  if (BigInt(now) >= datum.due) {
    throw new Error(`Installment overdue since ${new Date(Number(datum.due)).toISOString()}: Pay is closed, only Default`);
  }
  const e = equityShare(datum);
  const rent = datum.installment - e;
  const unit = payUnit(payAsset);
  const next: LeaseDatum = {
    ...datum,
    paid: datum.paid + 1n,
    equity: datum.equity + e,
    due: datum.due + datum.period,
  };
  const before = valueOf(utxo);
  const tag = tagOf(state);
  const rentPart = (lovelace?: bigint) =>
    output({
      address: datum.treasury,
      value: unit === "lovelace" ? { lovelace: lovelace ?? rent } : { [unit]: rent },
      datum: tag,
      label: "rent",
    });
  // An ADA rent can sit below min-UTxO; the validator only needs "at least rent".
  const rentOutput =
    unit === "lovelace" ? rentPart(maxOf(rent, minCoin(rentPart(), { coinsPerUtxoSize }))) : rentPart();

  const leasePart = (value: Record<string, bigint>) =>
    output({
      address: scripts.address,
      value,
      datum: { type: "inline", data: encodeLeaseDatum(next) },
      label: "lease",
    });
  const grown = { ...before, [unit]: (before[unit] ?? 0n) + e };
  // Lovelace never decreases (the validator's drain guard for non-ADA leases), but it
  // may have to grow: a first tUSDM deposit or a longer datum raises the min-UTxO.
  const leaseLovelace = maxOf(grown.lovelace ?? 0n, minCoin(leasePart(grown), { coinsPerUtxoSize }));
  const leaseOutput = leasePart({ ...grown, lovelace: leaseLovelace });

  return [
    spend.plutus({ utxo, script: leaseScript(scripts), redeemer: { data: PAY }, label: "lease" }),
    mint.plutus({
      script: leaseScript(scripts),
      redeemer: { data: SETTLE },
      assets: { [EQUITY_TOKEN]: e },
      label: "equity",
    }),
    referenceInput({ utxo: settingsUtxo, label: "settings" }),
    leaseOutput,
    ...(fund === undefined ? [rentOutput] : growFundParts(fund, unit, rent, coinsPerUtxoSize)),
    output({ address: datum.resident, value: { [scripts.equityUnit]: e }, label: "equityToResident" }),
    validity({ from: now }),
  ];
}

/**
 * Parts of a `Complete` transaction. With `treasury`, the escrow's payment
 * asset grows the fund state; a token lease's min-ADA returns to the payer.
 */
export function completeParts(
  state: LeaseState,
  settingsUtxo: UTxO,
  treasury?: { fund: FundTreasury; payAsset: PayAsset; coinsPerUtxoSize: number },
) {
  const { utxo, datum, scripts } = state;
  if (datum.equity < datum.equityTarget) {
    throw new Error(`Equity ${datum.equity} has not reached the target ${datum.equityTarget}`);
  }
  return [
    spend.plutus({ utxo, script: leaseScript(scripts), redeemer: { data: COMPLETE }, label: "lease" }),
    mint.plutus({
      script: leaseScript(scripts),
      redeemer: { data: SETTLE },
      assets: { [LEASE_TOKEN]: -1n },
      label: "burnLease",
    }),
    referenceInput({ utxo: settingsUtxo, label: "settings" }),
    ...(treasury === undefined
      ? [output({ address: datum.treasury, value: escrowOf(state), datum: tagOf(state), label: "escrow" })]
      : growFundParts(
          treasury.fund,
          payUnit(treasury.payAsset),
          quantityOf(utxo, payUnit(treasury.payAsset)),
          treasury.coinsPerUtxoSize,
          scripts.policyId,
        )),
    signersOf(datum),
  ];
}

/** Parts of an `Exit` transaction; `held` is the payer's balance of equity tokens. */
export function exitParts(state: LeaseState, held: bigint) {
  const { utxo, datum, scripts } = state;
  if (held < datum.equity) {
    throw new Error(`Exit needs all ${datum.equity} equity tokens in the wallet; it holds ${held}`);
  }
  const assets: Record<string, bigint> =
    datum.equity === 0n
      ? { [LEASE_TOKEN]: -1n }
      : { [LEASE_TOKEN]: -1n, [EQUITY_TOKEN]: -datum.equity };
  return [
    spend.plutus({ utxo, script: leaseScript(scripts), redeemer: { data: EXIT }, label: "lease" }),
    mint.plutus({ script: leaseScript(scripts), redeemer: { data: SETTLE }, assets, label: "burn" }),
    output({ address: datum.resident, value: escrowOf(state), datum: tagOf(state), label: "escrow" }),
    guard.pubKey({ keyHash: keyHashOf(datum.resident) }),
  ];
}

// One slot: the validity start is rounded down to a slot, so it must still land after `due`.
const SLOT_MS = 1_000;

/** Parts of a `Default` transaction; `now` is the current POSIX time in ms. */
export function defaultParts(state: LeaseState, now: number) {
  const { utxo, datum, scripts } = state;
  const from = Number(datum.due) + SLOT_MS;
  if (now < from) {
    throw new Error(`Installment not overdue yet: Default is possible after ${new Date(from).toISOString()}`);
  }
  return [
    spend.plutus({ utxo, script: leaseScript(scripts), redeemer: { data: DEFAULT }, label: "lease" }),
    mint.plutus({
      script: leaseScript(scripts),
      redeemer: { data: SETTLE },
      assets: { [LEASE_TOKEN]: -1n },
      label: "burnLease",
    }),
    output({ address: datum.resident, value: escrowOf(state), datum: tagOf(state), label: "escrow" }),
    validity({ from }),
    guard.pubKey({ keyHash: datum.operator }),
  ];
}

function maxOf(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}
