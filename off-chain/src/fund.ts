import {
  applyParamsToScript,
  builtinByteString,
  BuiltTx,
  guard,
  integer,
  mConStr0,
  mConStr1,
  mint,
  minCoin,
  NetworkInput,
  output,
  outputReference,
  referenceInput,
  resolveScriptHash,
  spend,
  stringToHex,
  TxBuilder,
  TxWallet,
  UTxO,
} from "@meshsdk/core";

import {
  bundledBlueprint,
  findSettingsUtxo,
  findValidator,
  GiftCardProvider,
  LANGUAGE_VERSION,
  SeedUtxo,
  SettingsRef,
} from "./contract.js";
import {
  decodeFundDatum,
  deployedOf,
  encodeFundDatum,
  FLOW,
  settleRedeemer,
  type FundDatum,
  type Position,
} from "./fund-datum.js";
import { FUND_TOKEN, payUnit, type PayAsset } from "./lease.js";

// Off-chain bindings for the investor `fund` validator (spec/fund.md,
// on-chain/validators/fund.ak). Investors deposit the payment asset and get
// `share` tokens at the price of the state UTxO; each lease payment grows that
// state in its own transaction (see `payParts` in ./lease.ts); burning shares
// withdraws a proportional part. Deposits and withdrawals read the Settings
// pause flag.

export { FUND_TOKEN, decodeFundDatum, deployedOf, encodeFundDatum, type FundDatum, type Position };
export const SHARE_TOKEN = stringToHex("share");
/** Smallest first deposit the validator accepts (on-chain `min_first_deposit`). */
export const MIN_FIRST_DEPOSIT = 1_000_000n;

const OPEN = mConStr0([]);
const SHARES = mConStr1([]);

export type FundScripts = {
  script: string;
  policyId: string;
  /** Script address of the fund: use it as a lease's treasury. */
  address: string;
  fundUnit: string;
  shareUnit: string;
};

/** The fund on chain: its state UTxO and totals. */
export type FundState = {
  state: UTxO;
  /** Payment asset in the state: the fund's cash. */
  assets: bigint;
  shares: bigint;
  /** Homes the fund paid for, at cost (lease script hash -> principal). */
  positions: Position[];
  /** Sum of `positions`. Shares are priced against `assets + deployed`. */
  deployed: bigint;
  scripts: FundScripts;
};

/** Shares a deposit mints at the current price, rounded down (spec/fund.md). */
export function sharesFor(deposit: bigint, assets: bigint, shares: bigint): bigint {
  if (deposit <= 0n) throw new Error("deposit must be > 0 units");
  if (shares === 0n) return deposit;
  if (assets === 0n) throw new Error("the fund has shares but no assets: deposits are closed");
  return (deposit * shares) / assets;
}

/** Payment asset a burn of `burn` shares withdraws, rounded down. */
export function payoutFor(burn: bigint, assets: bigint, shares: bigint): bigint {
  if (burn <= 0n || burn > shares) throw new Error(`burn must be between 1 and ${shares} shares`);
  return (burn * assets) / shares;
}

function quantityOf(utxo: UTxO, unit: string): bigint {
  return BigInt(utxo.output.amount.find((a) => a.unit === unit)?.quantity ?? "0");
}

/**
 * The fund state among the fund address's UTxOs: the one holding the thread
 * NFT. Anything else at the address is unspendable and not priced. Pure.
 */
export function fundStateOf(utxos: UTxO[], scripts: FundScripts, payAsset: PayAsset): FundState | undefined {
  const state = utxos.find((u) => quantityOf(u, scripts.fundUnit) === 1n && u.output.plutusData !== undefined);
  if (state === undefined) return undefined;
  const datum = decodeFundDatum(state.output.plutusData!);
  return {
    state,
    assets: quantityOf(state, payUnit(payAsset)),
    shares: datum.shares,
    positions: datum.positions,
    deployed: deployedOf(datum),
    scripts,
  };
}

/**
 * Parts of a deposit (`shareDelta > 0`) or withdraw (`< 0`): consume the
 * state, mint `shareDelta` shares, read Settings (both fail while paused) and
 * write the new state holding `assetsOut`. Minted shares and a withdrawal land
 * in the payer's change. Pure.
 */
export function updateParts(
  fund: FundState,
  payAsset: PayAsset,
  shareDelta: bigint,
  assetsOut: bigint,
  coinsPerUtxoSize: number,
  settingsUtxo: UTxO,
) {
  if (shareDelta === 0n) throw new Error("a deposit or withdraw moves shares; rent reaches the fund through a lease payment");
  const { state, scripts, shares, positions } = fund;
  const script = { code: scripts.script, version: LANGUAGE_VERSION };
  const unit = payUnit(payAsset);
  const statePart = (lovelace: bigint) =>
    output({
      address: scripts.address,
      value: { lovelace, [scripts.fundUnit]: 1n, ...(unit === "lovelace" ? {} : { [unit]: assetsOut }) },
      datum: { type: "inline", data: encodeFundDatum({ shares: shares + shareDelta, positions }) },
      label: "fund",
    });
  const lovelaceIn = quantityOf(state, "lovelace");
  // Lovelace never decreases in a token fund (on-chain drain guard); grow it if min-UTxO needs more.
  const lovelace = unit === "lovelace" ? assetsOut : maxOf(lovelaceIn, minCoin(statePart(lovelaceIn), { coinsPerUtxoSize }));
  return [
    spend.plutus({ utxo: state, script, redeemer: { data: FLOW }, label: "fundState" }),
    mint.plutus({ script, redeemer: { data: SHARES }, assets: { [SHARE_TOKEN]: shareDelta }, label: "shares" }),
    referenceInput({ utxo: settingsUtxo, label: "settings" }),
    statePart(lovelace),
  ];
}

export type FundContractInput = {
  provider: GiftCardProvider;
  network: NetworkInput;
  /** Pays fees, gets change (minted shares, withdrawals), signs. */
  wallet: TxWallet;
  payAsset: PayAsset;
  /** The Settings instance whose pause flag stops deposits, withdrawals, Deploy and Settle. */
  settings: SettingsRef;
  /** Key hashes allowed to sign a Deploy or Settle. Part of the fund's identity (its address). */
  managers: string[];
  /** How many distinct `managers` must sign (> 0). */
  threshold: number;
};

/** Throw on a manager set the validator would make unusable (threshold 0 never passes). */
export function validateManagers(managers: string[], threshold: number): void {
  if (managers.some((k) => !/^[0-9a-f]{56}$/.test(k))) throw new Error("each manager must be a 28-byte key hash (hex)");
  if (new Set(managers).size !== managers.length) throw new Error("managers must be distinct");
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > managers.length) {
    throw new Error(`threshold must be between 1 and ${managers.length} (the number of managers)`);
  }
}

export class FundContract {
  private readonly provider: GiftCardProvider;
  private readonly wallet: TxWallet;
  private readonly payAsset: PayAsset;
  private readonly settings: SettingsRef;
  private readonly builder: TxBuilder;
  private readonly managers: string[];
  private readonly threshold: number;

  constructor(input: FundContractInput) {
    validateManagers(input.managers, input.threshold);
    this.managers = input.managers;
    this.threshold = input.threshold;
    this.settings = input.settings;
    this.provider = input.provider;
    this.wallet = input.wallet;
    this.payAsset = input.payAsset;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
  }

  /** Parameterised script, policy id and address of the fund seeded by `seed`. Pure. */
  getScripts(seed: SeedUtxo): FundScripts {
    if (bundledBlueprint === null) {
      throw new Error("No blueprint was bundled into this build. Run the on-chain `just build`, then the off-chain build.");
    }
    const script = applyParamsToScript(
      findValidator(bundledBlueprint, "fund.mint"),
      [
        outputReference(seed.txHash, seed.outputIndex),
        builtinByteString(this.payAsset.policyId),
        builtinByteString(this.payAsset.assetName),
        builtinByteString(this.settings.policyId),
        builtinByteString(this.settings.tokenName),
        { list: this.managers.map((k) => builtinByteString(k)) },
        integer(this.threshold),
      ],
      "JSON",
    );
    const policyId = resolveScriptHash(script, LANGUAGE_VERSION);
    return {
      script,
      policyId,
      address: this.builder.scriptAddress({ code: script, version: LANGUAGE_VERSION }),
      fundUnit: policyId + FUND_TOKEN,
      shareUnit: policyId + SHARE_TOKEN,
    };
  }

  /** The fund seeded by `seed`, or undefined if it was never opened. */
  read = async (seed: SeedUtxo): Promise<FundState | undefined> => {
    const scripts = this.getScripts(seed);
    return fundStateOf(await this.provider.fetchAddressUTxOs(scripts.address), scripts, this.payAsset);
  };

  private async require(seed: SeedUtxo): Promise<FundState> {
    const fund = await this.read(seed);
    if (fund === undefined) throw new Error(`No fund for seed ${seed.txHash}#${seed.outputIndex}`);
    return fund;
  }

  private async settingsUtxo(): Promise<UTxO> {
    const utxo = await findSettingsUtxo(this.provider, this.settings);
    if (utxo === undefined) {
      throw new Error(`Settings UTxO not found at ${this.settings.address}. Launch it first (\`just settings-init\`).`);
    }
    return utxo;
  }

  private async coinsPerUtxoSize(): Promise<number> {
    return (await this.provider.fetchProtocolParameters(Number.NaN)).coinsPerUtxoSize; // NaN = current epoch
  }

  /** Open a fund with no shares. Keep the returned `seed`: it identifies the fund. */
  open = async (): Promise<{ built: BuiltTx; seed: SeedUtxo; address: string }> => {
    const { utxos } = await this.builder.readPayer(this.wallet);
    const seedUtxo = utxos[0];
    if (seedUtxo === undefined) throw new Error("No UTxOs found in wallet");
    const seed: SeedUtxo = { txHash: seedUtxo.txHash, outputIndex: seedUtxo.outputIndex };
    const scripts = this.getScripts(seed);
    const built = await this.builder.build(
      [
        spend.pubKey({ utxo: seedUtxo, label: "seed" }),
        mint.plutus({
          script: { code: scripts.script, version: LANGUAGE_VERSION },
          redeemer: { data: OPEN },
          assets: { [FUND_TOKEN]: 1n },
          label: "openFund",
        }),
        output({
          address: scripts.address,
          value: { [scripts.fundUnit]: 1n },
          datum: { type: "inline", data: encodeFundDatum({ shares: 0n, positions: [] }) },
          label: "fund",
        }),
      ],
      { payer: this.wallet },
    );
    return { built, seed, address: scripts.address };
  };

  /** Deposit `amount` base units; mints shares at the current price into the wallet. */
  deposit = async (seed: SeedUtxo, amount: bigint): Promise<BuiltTx> => {
    const fund = await this.require(seed);
    const minted = sharesFor(amount, fund.assets + fund.deployed, fund.shares);
    if (minted <= 0n) throw new Error("deposit too small: it would mint 0 shares");
    if (fund.shares === 0n && minted < MIN_FIRST_DEPOSIT) {
      throw new Error("first deposit too small: the fund needs at least 1 unit (1000000 base units) to open");
    }
    const parts = updateParts(
      fund,
      this.payAsset,
      minted,
      fund.assets + amount,
      await this.coinsPerUtxoSize(),
      await this.settingsUtxo(),
    );
    return this.builder.build(parts, { payer: this.wallet });
  };

  /** Burn `burn` shares from the wallet and withdraw their part of the fund. */
  withdraw = async (seed: SeedUtxo, burn: bigint): Promise<BuiltTx> => {
    const fund = await this.require(seed);
    const payout = payoutFor(burn, fund.assets + fund.deployed, fund.shares);
    if (payout > fund.assets) {
      throw new Error(
        `withdraw of ${payout} exceeds the fund's cash (${fund.assets}); the rest is deployed in homes. Burn fewer shares or wait for rent, completions or sales.`,
      );
    }
    const parts = updateParts(
      fund,
      this.payAsset,
      -burn,
      fund.assets - payout,
      await this.coinsPerUtxoSize(),
      await this.settingsUtxo(),
    );
    return this.builder.build(parts, { payer: this.wallet });
  };

  /**
   * A defaulted home of `lease` (its script hash) was sold: `proceeds` base
   * units enter the fund's cash from the wallet and the position closes. Sold
   * below cost, the share price drops here. `signers` are the manager key
   * hashes that will sign (at least `threshold`). Fails while paused.
   */
  settle = async (seed: SeedUtxo, lease: string, proceeds: bigint, signers: string[]): Promise<BuiltTx> => {
    const fund = await this.require(seed);
    if (!fund.positions.some(([key]) => key === lease)) throw new Error(`The fund has no position for lease ${lease}`);
    if (proceeds < 0n) throw new Error("proceeds must be >= 0");
    const parts = settleParts(
      fund,
      this.payAsset,
      lease,
      proceeds,
      requireManagers(signers, this.managers, this.threshold),
      await this.coinsPerUtxoSize(),
      await this.settingsUtxo(),
    );
    return this.builder.build(parts, { payer: this.wallet });
  };
}

/** The signer key hashes that count, checked against `managers` and `threshold`. Pure. */
export function requireManagers(signers: string[], managers: string[], threshold: number): string[] {
  const counted = [...new Set(signers)].filter((k) => managers.includes(k));
  if (counted.length < threshold) {
    throw new Error(`${threshold} of the fund's ${managers.length} managers must sign; got ${counted.length}`);
  }
  return counted;
}

/** Parts of a Settle: cash grows by `proceeds`, the position of `lease` closes. Pure. */
export function settleParts(
  fund: FundState,
  payAsset: PayAsset,
  lease: string,
  proceeds: bigint,
  signers: string[],
  coinsPerUtxoSize: number,
  settingsUtxo: UTxO,
) {
  const { state, scripts, shares, positions } = fund;
  const unit = payUnit(payAsset);
  const assetsOut = fund.assets + proceeds;
  const statePart = (lovelace: bigint) =>
    output({
      address: scripts.address,
      value: { lovelace, [scripts.fundUnit]: 1n, ...(unit === "lovelace" ? {} : { [unit]: assetsOut }) },
      datum: {
        type: "inline",
        data: encodeFundDatum({ shares, positions: positions.filter(([key]) => key !== lease) }),
      },
      label: "fund",
    });
  const lovelaceIn = quantityOf(state, "lovelace");
  const lovelace =
    unit === "lovelace" ? assetsOut : maxOf(lovelaceIn, minCoin(statePart(lovelaceIn), { coinsPerUtxoSize }));
  return [
    spend.plutus({
      utxo: state,
      script: { code: scripts.script, version: LANGUAGE_VERSION },
      redeemer: { data: settleRedeemer(lease) },
      label: "fundState",
    }),
    referenceInput({ utxo: settingsUtxo, label: "settings" }),
    statePart(lovelace),
    signers.map((keyHash) => guard.pubKey({ keyHash })),
  ];
}

function maxOf(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}
