// Browser-only lease client: builds transactions with the off-chain library
// and a CIP-30 wallet (Lace). Chain access goes through /api/chain.
import { setConnectedAddress } from "@/lib/wallet-session";
import {
  BlockfrostProvider,
  BrowserWallet,
  equityShare,
  FundContract,
  LeaseContract,
  parseSeed,
  payUnit,
  requireSigner,
  settingsRefFor,
  TUSDM_PREPROD,
  type SeedUtxo,
} from "aire-off-chain";
import deployment from "../../../off-chain/settings.json";
import { PREPROD } from "./preprod";
import { chainStatusMessage } from "./format";

export type LeaseView = {
  paid: bigint;
  equity: bigint;
  target: bigint;
  installment: bigint;
  /** POSIX ms by which the next installment is due. */
  due: bigint;
  treasury: string;
  resident: string;
  /** Rent paid to the treasury so far: paid × (installment − equity share). */
  rentTotal: bigint;
  /** tUSDM currently held at the treasury address (the investor's wallet). */
  treasuryBalance: bigint;
  /** Part of each installment that goes to escrow as equity. */
  share: bigint;
  /** Part of each installment that goes to the treasury as rent. */
  rent: bigint;
  /** tUSDM locked in the lease UTxO right now (the escrow). */
  escrowHeld: bigint;
  /** Script address holding the escrow. */
  escrowAddress: string;
  /** Asset unit of the equity tokens minted to the resident. */
  equityUnit: string;
};

export function leaseSeed(): SeedUtxo | null {
  try {
    return parseSeed(process.env.NEXT_PUBLIC_LEASE_SEED || PREPROD.leaseSeed);
  } catch {
    return null;
  }
}

let provider: BlockfrostProvider | undefined;
function chain(): BlockfrostProvider {
  if (typeof window === "undefined") throw new Error("lease-client runs in the browser only");
  provider ??= new BlockfrostProvider(`${window.location.origin}/api/chain`);
  return provider;
}

const settings = () => settingsRefFor(deployment, 0);

function contract(wallet: BrowserWallet): LeaseContract {
  // A lease whose treasury is the fund grows the fund state in the same Pay.
  const seed = fundSeed();
  return new LeaseContract({
    provider: chain(),
    network: "preprod",
    wallet,
    settings: settings(),
    payAsset: TUSDM_PREPROD,
    fundScript: seed === null || fundManagers() === null ? undefined : fundContract(wallet).getScripts(seed).script,
  });
}

async function enableLace(walletId?: string): Promise<BrowserWallet> {
  // Extensions inject window.cardano asynchronously: give them a second after page load.
  let installed = BrowserWallet.getInstalledWallets();
  for (let i = 0; i < 10 && installed.length === 0; i++) {
    await new Promise((r) => setTimeout(r, 100));
    installed = BrowserWallet.getInstalledWallets();
  }
  const id = walletId ?? installed.find((w) => `${w.id} ${w.name}`.toLowerCase().includes("lace"))?.id;
  if (id === undefined) {
    const seen = installed.map((w) => w.id).join(", ") || "ninguna";
    throw new Error(`No encontramos Lace en este navegador (wallets detectadas: ${seen}).`);
  }
  return BrowserWallet.enable(id);
}

/** Asks Lace for access and returns the address it pays from; the panels reuse this grant. */
export async function connectWallet(): Promise<string> {
  const address = await (await enableLace()).getChangeAddress();
  setConnectedAddress(address);
  return address;
}

export async function connectTenant(
  walletId?: string,
): Promise<{ wallet: BrowserWallet; lease: LeaseContract; address: string }> {
  const wallet = await enableLace(walletId);
  const address = await wallet.getChangeAddress();
  setConnectedAddress(address);
  return { wallet, lease: contract(wallet), address };
}

// Reading needs no signer; the wallet slot is never used by findLease or getScripts.
const reader = () => contract(undefined as unknown as BrowserWallet);

/** Escrow address and equity unit of the configured lease; known even after it ended. */
export function leaseAddresses(
  seed: SeedUtxo | null = leaseSeed(),
): { escrowAddress: string; equityUnit: string } | null {
  if (seed === null) return null;
  try {
    const scripts = reader().getScripts(seed);
    return { escrowAddress: scripts.address, equityUnit: scripts.equityUnit };
  } catch {
    // No bundled blueprint: readLease reports that error in the banner.
    return null;
  }
}

// Mesh's provider turns any HTTP failure into "no UTxOs", which would read as
// "lease ended" or "no fund". Probe the proxy first so a config or quota error surfaces.
async function probeChain(): Promise<void> {
  const probe = await fetch("/api/chain/blocks/latest", { cache: "no-store" });
  const problem = chainStatusMessage(probe.status, await probe.text());
  if (problem !== null) throw new Error(problem);
}

/** Lease state read without a wallet; null when the seed is unset or the lease ended. */
export async function readLease(lease?: LeaseContract, seed = leaseSeed()): Promise<LeaseView | null> {
  if (seed === null) return null;
  await probeChain();
  const state = await (lease ?? reader()).findLease(seed);
  if (state === undefined) return null;
  const d = state.datum;
  const unit = payUnit(TUSDM_PREPROD);
  const amountOf = (u: { output: { amount: { unit: string; quantity: string }[] } }) =>
    BigInt(u.output.amount.find((a) => a.unit === unit)?.quantity ?? "0");
  const held = await chain().fetchAddressUTxOs(d.treasury, unit);
  const treasuryBalance = held.reduce((sum, u) => sum + amountOf(u), 0n);
  const share = equityShare(d);
  return {
    paid: d.paid,
    equity: d.equity,
    target: d.equityTarget,
    installment: d.installment,
    due: d.due,
    treasury: d.treasury,
    resident: d.resident,
    rentTotal: d.paid * (d.installment - share),
    treasuryBalance,
    share,
    rent: d.installment - share,
    escrowHeld: amountOf(state.utxo),
    escrowAddress: state.scripts.address,
    equityUnit: state.scripts.equityUnit,
  };
}

/** Hashes of every transaction that touched the escrow address, oldest first. */
// ponytail: first Blockfrost page only (100 txs); a demo lease never gets close.
export async function readTimelineTxs(escrowAddress: string, order: "asc" | "desc" = "asc"): Promise<string[]> {
  const res = await fetch(`/api/chain/addresses/${escrowAddress}/transactions?order=${order}`, {
    cache: "no-store",
  });
  const body = await res.text();
  // A fresh script address with no history is a 404 for Blockfrost.
  if (res.status === 404) return [];
  const problem = chainStatusMessage(res.status, body);
  if (problem !== null) throw new Error(problem);
  return (JSON.parse(body) as { tx_hash: string }[]).map((t) => t.tx_hash);
}

async function signAndSubmit(built: Awaited<ReturnType<LeaseContract["pay"]>>, wallet: BrowserWallet) {
  await built.sign({ signers: [wallet] });
  await built.submit();
  return built.txHash;
}

export async function payInstallment(lease: LeaseContract, wallet: BrowserWallet): Promise<string> {
  const seed = leaseSeed();
  if (seed === null) throw new Error("Falta configurar NEXT_PUBLIC_LEASE_SEED.");
  return signAndSubmit(await lease.pay(seed), wallet);
}

export async function exitLease(lease: LeaseContract, wallet: BrowserWallet, address: string): Promise<string> {
  const seed = leaseSeed();
  const view = await readLease(lease);
  if (seed === null || view === null) throw new Error("Este contrato ya terminó.");
  requireSigner(view.resident, [address], "La wallet del inquilino");
  return signAndSubmit(await lease.exit(seed), wallet);
}

// ---- Investor fund (spec/fund.md) ----

export function fundSeed(): SeedUtxo | null {
  try {
    return parseSeed(process.env.NEXT_PUBLIC_FUND_SEED || PREPROD.fundSeed);
  } catch {
    return null;
  }
}

/**
 * The fund's managers and threshold (NEXT_PUBLIC_FUND_MANAGERS: comma-separated
 * key hashes; NEXT_PUBLIC_FUND_THRESHOLD). They are fund parameters: with
 * the seed they set the fund's address. Null when unset.
 */
export function fundManagers(): { managers: string[]; threshold: number } | null {
  const managers = (process.env.NEXT_PUBLIC_FUND_MANAGERS || PREPROD.fundManagers)
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k !== "");
  const threshold = Number(process.env.NEXT_PUBLIC_FUND_THRESHOLD || PREPROD.fundThreshold);
  return managers.length > 0 && Number.isInteger(threshold) ? { managers, threshold } : null;
}

function fundContract(wallet: BrowserWallet): FundContract {
  const params = fundManagers();
  if (params === null) throw new Error("Falta configurar NEXT_PUBLIC_FUND_MANAGERS y NEXT_PUBLIC_FUND_THRESHOLD");
  return new FundContract({
    provider: chain(),
    network: "preprod",
    wallet,
    payAsset: TUSDM_PREPROD,
    settings: settings(),
    ...params,
  });
}

export type FundView = {
  /** tUSDM cash in the fund's state UTxO: every rent payment grows it in the same transaction. */
  assets: bigint;
  /** tUSDM paid for homes, counted at cost until sold. */
  deployed: bigint;
  /** What shares are priced against: cash + deployed. */
  value: bigint;
  shares: bigint;
  /** Fund script address: a lease whose treasury is this pays rent to the fund. */
  address: string;
  shareUnit: string;
};

/** Fund totals read without a wallet; null when NEXT_PUBLIC_FUND_SEED is unset or the fund was never opened. */
export async function readFund(): Promise<FundView | null> {
  const seed = fundSeed();
  if (seed === null || fundManagers() === null) return null;
  await probeChain();
  const fund = await fundContract(undefined as unknown as BrowserWallet).read(seed);
  if (fund === undefined) return null;
  return {
    assets: fund.assets,
    deployed: fund.deployed,
    value: fund.assets + fund.deployed,
    shares: fund.shares,
    address: fund.scripts.address,
    shareUnit: fund.scripts.shareUnit,
  };
}

export type Investor = { wallet: BrowserWallet; fund: FundContract; address: string };

export async function connectInvestor(walletId?: string): Promise<Investor> {
  const wallet = await enableLace(walletId);
  const address = await wallet.getChangeAddress();
  setConnectedAddress(address);
  return { wallet, fund: fundContract(wallet), address };
}

/** Fund shares held by the connected wallet. */
export async function sharesHeld(investor: Investor, shareUnit: string): Promise<bigint> {
  const balance = await investor.wallet.getBalance();
  return BigInt(balance.find((a) => a.unit === shareUnit)?.quantity ?? "0");
}

/** tUSDM and tADA held by a connected wallet (investor or tenant), in base units. */
export async function walletBalances(investor: Pick<Investor, "wallet">): Promise<{ tusdm: bigint; ada: bigint }> {
  const balance = await investor.wallet.getBalance();
  const qty = (unit: string) => BigInt(balance.find((a) => a.unit === unit)?.quantity ?? "0");
  return { tusdm: qty(payUnit(TUSDM_PREPROD)), ada: qty("lovelace") };
}

function requireFundSeed(): SeedUtxo {
  const seed = fundSeed();
  if (seed === null) throw new Error("Falta configurar NEXT_PUBLIC_FUND_SEED.");
  return seed;
}

export async function depositToFund(investor: Investor, amount: bigint): Promise<string> {
  return signAndSubmit(await investor.fund.deposit(requireFundSeed(), amount), investor.wallet);
}

export async function withdrawFromFund(investor: Investor, shares: bigint): Promise<string> {
  return signAndSubmit(await investor.fund.withdraw(requireFundSeed(), shares), investor.wallet);
}

/** Fund script address, computed without the chain; null when the fund seed is unset or no blueprint was bundled. */
export function fundAddress(): string | null {
  const seed = fundSeed();
  if (seed === null) return null;
  try {
    return fundContract(undefined as unknown as BrowserWallet).getScripts(seed).address;
  } catch {
    return null;
  }
}
