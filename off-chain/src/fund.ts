import {
  applyParamsToScript,
  builtinByteString,
  BuiltTx,
  deserializeDatum,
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
import { FUND_TOKEN, payUnit, type PayAsset } from "./lease.js";

// Off-chain bindings for the investor `fund` validator (spec/fund.md,
// on-chain/validators/fund.ak). Investors deposit the payment asset and get
// `share` tokens at the price of the state UTxO; each lease payment grows that
// state in its own transaction (see `payParts` in ./lease.ts); burning shares
// withdraws a proportional part. Deposits and withdrawals read the Settings
// pause flag.

export { FUND_TOKEN };
export const SHARE_TOKEN = stringToHex("share");
/** Smallest first deposit the validator accepts (on-chain `min_first_deposit`). */
export const MIN_FIRST_DEPOSIT = 1_000_000n;

const OPEN = mConStr0([]);
const SHARES = mConStr1([]);
const ANY = mConStr0([]); // the spend handler ignores its redeemer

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
  /** Payment asset in the state: the pool shares are priced against. */
  assets: bigint;
  shares: bigint;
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

export function encodeFundDatum(shares: bigint) {
  return mConStr0([shares]);
}

export function decodeFundDatum(cbor: string): bigint {
  const { fields } = deserializeDatum<{ fields: { int?: number | bigint }[] }>(cbor);
  const n = fields?.[0]?.int;
  if (fields?.length !== 1 || n === undefined) throw new Error("not a FundDatum");
  return BigInt(n);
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
  return {
    state,
    assets: quantityOf(state, payUnit(payAsset)),
    shares: decodeFundDatum(state.output.plutusData!),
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
  const { state, scripts, shares } = fund;
  const script = { code: scripts.script, version: LANGUAGE_VERSION };
  const unit = payUnit(payAsset);
  const statePart = (lovelace: bigint) =>
    output({
      address: scripts.address,
      value: { lovelace, [scripts.fundUnit]: 1n, ...(unit === "lovelace" ? {} : { [unit]: assetsOut }) },
      datum: { type: "inline", data: encodeFundDatum(shares + shareDelta) },
      label: "fund",
    });
  const lovelaceIn = quantityOf(state, "lovelace");
  // Lovelace never decreases in a token fund (on-chain drain guard); grow it if min-UTxO needs more.
  const lovelace = unit === "lovelace" ? assetsOut : maxOf(lovelaceIn, minCoin(statePart(lovelaceIn), { coinsPerUtxoSize }));
  return [
    spend.plutus({ utxo: state, script, redeemer: { data: ANY }, label: "fundState" }),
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
  /** The Settings instance whose pause flag stops deposits and withdrawals. */
  settings: SettingsRef;
};

export class FundContract {
  private readonly provider: GiftCardProvider;
  private readonly wallet: TxWallet;
  private readonly payAsset: PayAsset;
  private readonly settings: SettingsRef;
  private readonly builder: TxBuilder;

  constructor(input: FundContractInput) {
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
          datum: { type: "inline", data: encodeFundDatum(0n) },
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
    const minted = sharesFor(amount, fund.assets, fund.shares);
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
    const payout = payoutFor(burn, fund.assets, fund.shares);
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
}

function maxOf(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}
