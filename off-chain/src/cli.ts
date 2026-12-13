import { getBundledValidators, hasBundledBlueprint } from "./contract.js";
import {
  createGiftCardContractFromEnv,
  createWalletFromEnv,
  DEPLOYMENT_FILE,
  type GiftCardEnv,
  loadDeployment,
  loadEnv,
  resolveNetwork,
  saveDeployment,
  topupOnDevnet,
  waitForTx,
  waitUntil,
} from "./node.js";
import { deserializeAddress, MeshWallet } from "@meshsdk/core";
import { LeaseContract, parseSeed, payAssetFromEnv, payUnit, requireSigner, type PayAsset } from "./lease.js";
import { launchSettings } from "./settings.js";
import { FundContract, payoutFor, requireManagers } from "./fund.js";

// Runnable entry point for `just dev` / `npm start` and the Settings and gift
// card commands. It submits real transactions when the blueprint is bundled and
// the required environment variables are present, and degrades to guidance
// otherwise. The blueprint is bundled from ../blueprint/plutus.json before this
// runs (the npm "pre" hooks call scripts/bundle-blueprint.mjs).
//
//   npm start                                 # status: blueprint + env + settings
//   npx tsx src/cli.ts settings-init [delayMs] # launch the Settings instance
//   npx tsx src/cli.ts pause | unpause         # propose + apply the pause flag
//   npx tsx src/cli.ts create <name> <lovelace>
//   npx tsx src/cli.ts redeem <createTxHash>
//   npx tsx src/cli.ts lease-open <resident-addr> <treasury-addr> <installment> <equity-bps> <target> [period-ms]
//   npx tsx src/cli.ts lease-pay | lease-complete | lease-exit | lease-default | lease-status <txhash#index>
//   npx tsx src/cli.ts fund-open
//   npx tsx src/cli.ts fund-deposit <fund-seed> <amount> | fund-withdraw <fund-seed> <shares>
//   npx tsx src/cli.ts fund-status <fund-seed>
//
// Fund deposits and withdrawals are signed by INVESTOR_MNEMONIC (else MNEMONIC)
// and fail while the protocol is paused. lease-pay / lease-complete on a lease
// whose treasury is the fund need FUND_SEED (the fund's seed, txhash#index):
// the same transaction grows the fund state.
//
// Lease amounts are base units of PAY_ASSET (ada → lovelace, tusdm → 1e-6 USDM).
// MNEMONIC is the operator's wallet (it pays fees). Open, complete and exit
// also need the resident's signature: set RESIDENT_MNEMONIC, or use the
// operator's own address as the resident for a single-wallet demo.

async function printStatus(): Promise<void> {
  if (!hasBundledBlueprint()) {
    console.log("No blueprint bundled.");
    console.log(
      "Build the on-chain component first:  just -f ../on-chain/Justfile build",
    );
    return;
  }

  const { giftCard, redeem } = getBundledValidators();
  console.log("Bundled on-chain blueprint:");
  console.log(`  gift_card (mint):  ${giftCard.length} hex chars`);
  console.log(`  redeem    (spend): ${redeem.length} hex chars`);
  console.log("");

  const env = loadEnv();
  if (!env.ok) {
    console.log("To submit transactions, set the following (see .env.example):");
    for (const key of env.missing) console.log(`  - ${key}`);
    return;
  }

  const deployment = loadDeployment();
  if (deployment === null) {
    console.log("Environment ready. No Settings instance yet; launch one with:");
    console.log("  npx tsx src/cli.ts settings-init");
    return;
  }
  const { settings } = await createGiftCardContractFromEnv({ env: env.env, deployment });
  try {
    const state = await settings.read();
    console.log(`Settings: pause_protocol = ${state.paused}`);
    if (state.pending) {
      const at = new Date(state.pending.applyAfter).toISOString();
      console.log(`  pending: pause_protocol = ${state.pending.paused} (apply after ${at})`);
    }
  } catch (err) {
    console.log(err instanceof Error ? err.message : String(err));
  }
}

function requireEnv(): GiftCardEnv {
  if (!hasBundledBlueprint()) {
    throw new Error(
      "No blueprint bundled. Build on-chain first: " +
        "just -f ../on-chain/Justfile build",
    );
  }
  const env = loadEnv();
  if (!env.ok) {
    throw new Error(
      `Missing required configuration: ${env.missing.join(", ")}. ` +
        "See .env.example.",
    );
  }
  return env.env;
}

async function connect() {
  const env = requireEnv();
  const deployment = loadDeployment();
  if (deployment === null) {
    throw new Error(
      `No Settings instance (${DEPLOYMENT_FILE} missing). Launch one first: ` +
        "npx tsx src/cli.ts settings-init",
    );
  }
  return createGiftCardContractFromEnv({ env, deployment });
}

async function settingsInit(applyDelay: number): Promise<void> {
  const env = requireEnv();
  const { wallet, provider } = await createWalletFromEnv(env);

  // On a local devnet, top the wallet up from the faucet so a fresh wallet has
  // funds + collateral. Amount is in ADA. No-op (and not needed) on Blockfrost.
  const address = await wallet.getChangeAddress();
  if (await topupOnDevnet(provider, address, "10000")) {
    console.log(`Funded ${address.slice(0, 20)}… from the devnet faucet.`);
  }

  const { built, deployment } = await launchSettings({
    provider,
    wallet,
    network: await resolveNetwork(env, provider),
    applyDelay,
  });
  await built.sign();
  await built.submit();
  const { txHash } = built;
  await waitForTx(provider, txHash, address);
  saveDeployment(deployment);

  console.log("Settings launched with pause_protocol = false.");
  console.log(`  tx: ${txHash}`);
  console.log(`  saved to ${DEPLOYMENT_FILE}; gift cards are bound to it.`);
}

async function setPaused(paused: boolean): Promise<void> {
  const { settings, provider, wallet } = await connect();
  const address = await wallet.getChangeAddress();

  // The settings validator rejects a proposal that doesn't change the value.
  const state = await settings.read();
  if (state.paused === paused && state.pending === null) {
    console.log(`Already pause_protocol = ${paused}; nothing to do.`);
    return;
  }

  let applyAfter: number;
  if (state.pending?.paused === paused) {
    applyAfter = state.pending.applyAfter;
    console.log(`pause_protocol = ${paused} is already proposed; applying it.`);
  } else {
    const proposal = await settings.proposePaused(paused);
    await proposal.built.sign();
    await proposal.built.submit();
    const proposeTx = proposal.built.txHash;
    console.log(`Proposed pause_protocol = ${paused}.`);
    console.log(`  tx: ${proposeTx}`);
    await waitForTx(provider, proposeTx, address);
    applyAfter = proposal.applyAfter;
  }

  console.log(`Waiting until ${new Date(applyAfter).toISOString()} to apply it…`);
  await waitUntil(provider, applyAfter);

  const apply = await settings.apply();
  await apply.sign();
  await apply.submit();
  const applyTx = apply.txHash;
  await waitForTx(provider, applyTx, address);
  console.log(`Applied: pause_protocol = ${paused}.`);
  console.log(`  tx: ${applyTx}`);
}

async function create(tokenName: string, lovelace: string): Promise<void> {
  const { contract, wallet, provider } = await connect();

  const address = await wallet.getChangeAddress();
  const topped = await topupOnDevnet(provider, address, "10000"); // 10,000 ADA
  if (topped) console.log(`Funded ${address.slice(0, 20)}… from the devnet faucet.`);

  const built = await contract.createGiftCard(tokenName, { lovelace: BigInt(lovelace) });
  await built.sign(); // the wallet signs
  await built.submit();
  const { txHash } = built;
  await waitForTx(provider, txHash, address);

  console.log(`Gift card "${tokenName}" created.`);
  console.log(`  tx: ${txHash}`);
  console.log("Redeem it with:");
  console.log(`  npx tsx src/cli.ts redeem ${txHash}`);
}

async function redeem(createTxHash: string): Promise<void> {
  const { contract, provider, wallet } = await connect();

  const giftCardUtxo = await contract.getGiftCardUtxo(createTxHash);
  if (giftCardUtxo === undefined) {
    throw new Error(
      `No gift-card UTxO (output with an inline datum) found in tx ${createTxHash}.`,
    );
  }

  const built = await contract.redeemGiftCard(giftCardUtxo);
  await built.sign();
  await built.submit();
  const { txHash } = built;
  await waitForTx(provider, txHash, await wallet.getChangeAddress());

  console.log("Gift card redeemed; assets released to your wallet.");
  console.log(`  tx: ${txHash}`);
}


// ---------------------------------- lease -----------------------------------

/**
 * The fund's managers (FUND_MANAGERS: comma-separated key hashes) and
 * threshold (FUND_THRESHOLD). Both are fund parameters: they set its address.
 */
function fundManagersFromEnv(): { managers: string[]; threshold: number } {
  const managers = (process.env.FUND_MANAGERS ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k !== "");
  const threshold = Number(process.env.FUND_THRESHOLD ?? "");
  if (managers.length === 0 || !Number.isInteger(threshold)) {
    throw new Error("Set FUND_MANAGERS (comma-separated key hashes) and FUND_THRESHOLD (how many must sign).");
  }
  return { managers, threshold };
}

/** Manager wallets that sign a Deploy or Settle (MANAGER_MNEMONICS, one mnemonic per `;`). */
async function managerWallets(env: GiftCardEnv, provider: Awaited<ReturnType<typeof connect>>["provider"]) {
  const phrases = (process.env.MANAGER_MNEMONICS ?? "")
    .split(";")
    .map((p) => p.trim())
    .filter((p) => p !== "");
  return Promise.all(
    phrases.map(async (words) => {
      const w = new MeshWallet({
        networkId: env.networkId,
        fetcher: provider,
        submitter: provider,
        key: { type: "mnemonic", words: words.split(/\s+/) },
      });
      await w.init();
      const keyHash = deserializeAddress(await w.getChangeAddress()).pubKeyHash;
      return { wallet: w, keyHash };
    }),
  );
}

async function connectLease() {
  const env = requireEnv();
  const { settings, wallet, provider } = await connect();
  const payAsset = payAssetFromEnv();
  const network = await resolveNetwork(env, provider);
  const residentWords = process.env.RESIDENT_MNEMONIC?.trim();
  let resident: MeshWallet | undefined;
  if (residentWords) {
    resident = new MeshWallet({
      networkId: env.networkId,
      fetcher: provider,
      submitter: provider,
      key: { type: "mnemonic", words: residentWords.split(/\s+/) },
    });
    await resident.init();
  }
  // A lease whose treasury is the fund pays into the fund state: FUND_SEED names it.
  const fundSeed = process.env.FUND_SEED?.trim();
  const fundScript = fundSeed
    ? new FundContract({ provider, network, wallet, payAsset, settings: settings.ref, ...fundManagersFromEnv() })
        .getScripts(parseSeed(fundSeed)).script
    : undefined;
  const lease = (w: MeshWallet) =>
    new LeaseContract({ provider, network, wallet: w, settings: settings.ref, payAsset, fundScript });
  return { env, wallet, resident, provider, payAsset, lease, settings, network };
}

function txLink(env: GiftCardEnv, txHash: string): string {
  return env.provider.kind === "yaci" || env.network === "mainnet"
    ? `  tx: ${txHash}`
    : `  tx: https://${env.network}.cardanoscan.io/transaction/${txHash}`;
}

function assetLabel(a: PayAsset): string {
  return payUnit(a) === "lovelace" ? "lovelace" : "tUSDM (1e-6)";
}

function bigintArg(name: string, text: string | undefined): bigint {
  if (text === undefined || !/^\d+$/.test(text)) throw new Error(`${name} must be a whole number, got "${text}"`);
  return BigInt(text);
}

const THIRTY_DAYS_MS = 30n * 24n * 60n * 60n * 1000n;

async function leaseOpen(args: string[]): Promise<void> {
  const [residentAddress, treasuryAddress, installment, bps, target, period, principalText, sellerAddress] = args;
  if (residentAddress === undefined || treasuryAddress === undefined) {
    throw new Error(
      "usage: lease-open <resident-addr> <treasury-addr> <installment> <equity-bps> <target> [period-ms] [principal seller-addr]",
    );
  }
  const principal = principalText === undefined ? 0n : bigintArg("principal", principalText);
  const { env, wallet, resident, provider, payAsset, lease } = await connectLease();
  const operatorAddress = await wallet.getChangeAddress();
  if (await topupOnDevnet(provider, operatorAddress, "10000")) {
    console.log(`Funded ${operatorAddress.slice(0, 20)}… from the devnet faucet.`);
  }
  // A financed lease is also the fund's Deploy: the managers sign it too.
  const managers = principal > 0n ? await managerWallets(env, provider) : [];
  if (principal > 0n) {
    const { managers: keys, threshold } = fundManagersFromEnv();
    requireManagers(managers.map((m) => m.keyHash), keys, threshold);
  }
  const signers = [...(resident ? [wallet, resident] : [wallet]), ...managers.map((m) => m.wallet)];
  requireSigner(residentAddress, await Promise.all(signers.map((w) => w.getChangeAddress())), "The resident");
  const { built, seed } = await lease(wallet).open({
    residentAddress,
    treasuryAddress,
    operatorAddress,
    installment: bigintArg("installment", installment),
    equityBps: bigintArg("equity-bps", bps),
    equityTarget: bigintArg("target", target),
    period: period === undefined ? THIRTY_DAYS_MS : bigintArg("period-ms", period),
    principal,
    sellerAddress,
    managerSigners: managers.map((m) => m.keyHash),
  });
  await built.sign({ signers });
  await built.submit();
  await waitForTx(provider, built.txHash, operatorAddress);
  console.log(`Lease opened in ${assetLabel(payAsset)}.`);
  console.log(txLink(env, built.txHash));
  console.log(`  seed: ${seed.txHash}#${seed.outputIndex}  (use it for lease-pay / lease-status)`);
}

async function leaseStatus(seedText: string): Promise<void> {
  const { wallet, payAsset, lease } = await connectLease();
  const state = await lease(wallet).findLease(parseSeed(seedText));
  if (state === undefined) {
    console.log("No open lease for this seed (completed, exited, or another PAY_ASSET).");
    return;
  }
  const d = state.datum;
  console.log(`Lease ${seedText} (${assetLabel(payAsset)})`);
  console.log(`  installment: ${d.installment}  equity share: ${d.equityBps} bps`);
  console.log(`  paid: ${d.paid} installments`);
  console.log(`  equity: ${d.equity} / ${d.equityTarget}`);
  console.log(`  next installment due: ${new Date(Number(d.due)).toISOString()} (period ${d.period} ms)`);
  console.log(`  escrow: ${state.scripts.address}`);
}

async function leaseAct(action: "pay" | "complete" | "exit" | "default", seedText: string): Promise<void> {
  const seed = parseSeed(seedText);
  const { env, wallet, resident, provider, lease } = await connectLease();
  // Exit is the resident's own move: their wallet pays and must hold the equity tokens.
  const payer = action === "exit" ? (resident ?? wallet) : wallet;
  const signers = action === "complete" && resident ? [wallet, resident] : [payer];
  if (action === "complete" || action === "exit") {
    const state = await lease(payer).findLease(seed);
    if (state === undefined) throw new Error(`No open lease for seed ${seedText}`);
    requireSigner(state.datum.resident, await Promise.all(signers.map((w) => w.getChangeAddress())), "The resident");
  }
  const built = await lease(payer)[action](seed);
  await built.sign({ signers });
  await built.submit();
  await waitForTx(provider, built.txHash, await payer.getChangeAddress());
  console.log(`lease-${action} done.`);
  console.log(txLink(env, built.txHash));
}

async function connectFund() {
  const { env, wallet, provider, payAsset, settings, network } = await connectLease();
  const investorWords = process.env.INVESTOR_MNEMONIC?.trim();
  let investor: MeshWallet = wallet;
  if (investorWords) {
    investor = new MeshWallet({
      networkId: env.networkId,
      fetcher: provider,
      submitter: provider,
      key: { type: "mnemonic", words: investorWords.split(/\s+/) },
    });
    await investor.init();
  }
  const params = fundManagersFromEnv();
  const fund = (w: MeshWallet) =>
    new FundContract({ provider, network, wallet: w, payAsset, settings: settings.ref, ...params });
  return { env, wallet, investor, provider, payAsset, fund };
}

async function fundOpen(): Promise<void> {
  const { env, wallet, provider, fund } = await connectFund();
  const { built, seed, address } = await fund(wallet).open();
  await built.sign({ signers: [wallet] });
  await built.submit();
  await waitForTx(provider, built.txHash, await wallet.getChangeAddress());
  console.log("Fund opened.");
  console.log(txLink(env, built.txHash));
  console.log(`  seed: ${seed.txHash}#${seed.outputIndex}  (use it for fund-deposit / fund-status)`);
  console.log(`  address: ${address}  (use it as the lease treasury)`);
}

async function fundStatus(seedText: string): Promise<void> {
  const { investor, payAsset, fund } = await connectFund();
  const contract = fund(investor);
  const state = await contract.read(parseSeed(seedText));
  if (state === undefined) {
    console.log("No fund for this seed.");
    return;
  }
  const held = (await investor.getUtxos()).reduce(
    (sum, u) => sum + BigInt(u.output.amount.find((a) => a.unit === state.scripts.shareUnit)?.quantity ?? "0"),
    0n,
  );
  const value = state.assets + state.deployed;
  const price = state.shares === 0n ? 1 : Number(value) / Number(state.shares);
  console.log(`Fund ${seedText} (${assetLabel(payAsset)})`);
  console.log(`  cash: ${state.assets} (in the state UTxO; value sent to the address outside it is stuck)`);
  console.log(`  deployed: ${state.deployed} in ${state.positions.length} home(s), at cost`);
  for (const [lease, principal] of state.positions) console.log(`    lease ${lease}: ${principal}`);
  console.log(`  shares: ${state.shares}  value per share (cash + deployed): ${price.toFixed(6)}`);
  console.log(`  investor holds: ${held} shares = ${held === 0n ? 0n : payoutFor(held, value, state.shares)} units`);
  console.log(`  address: ${state.scripts.address}`);
}

async function fundAct(action: "deposit" | "withdraw", seedText: string, amountText: string | undefined): Promise<void> {
  const { env, investor, provider, fund } = await connectFund();
  const amount = bigintArg(action === "deposit" ? "amount" : "shares", amountText);
  const built = await fund(investor)[action](parseSeed(seedText), amount);
  await built.sign({ signers: [investor] });
  await built.submit();
  await waitForTx(provider, built.txHash, await investor.getChangeAddress());
  console.log(`fund-${action} done.`);
  console.log(txLink(env, built.txHash));
}

async function fundSettle(seedText: string, lease: string | undefined, proceedsText: string | undefined): Promise<void> {
  if (lease === undefined || !/^[0-9a-f]{56}$/.test(lease)) {
    throw new Error("usage: fund-settle <fund txhash#index> <lease script hash> <proceeds>");
  }
  const { env, wallet, provider, fund } = await connectFund();
  const managers = await managerWallets(env, provider);
  const built = await fund(wallet).settle(
    parseSeed(seedText),
    lease,
    bigintArg("proceeds", proceedsText),
    managers.map((m) => m.keyHash),
  );
  await built.sign({ signers: [wallet, ...managers.map((m) => m.wallet)] });
  await built.submit();
  await waitForTx(provider, built.txHash, await wallet.getChangeAddress());
  console.log("fund-settle done: the position is closed and the proceeds are in the fund's cash.");
  console.log(txLink(env, built.txHash));
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  switch (command) {
    case undefined:
    case "status":
      await printStatus();
      break;
    case "settings-init": {
      const delay = Number(args[0] ?? "0");
      if (!Number.isSafeInteger(delay) || delay < 0) {
        throw new Error("usage: settings-init [applyDelayMs]");
      }
      await settingsInit(delay);
      break;
    }
    case "pause":
      await setPaused(true);
      break;
    case "unpause":
      await setPaused(false);
      break;
    case "create":
      if (args.length < 2) {
        throw new Error("usage: create <tokenName> <lovelace>");
      }
      await create(args[0]!, args[1]!);
      break;
    case "redeem":
      if (args.length < 1) {
        throw new Error("usage: redeem <createTxHash>");
      }
      await redeem(args[0]!);
      break;
    case "lease-open":
      await leaseOpen(args);
      break;
    case "lease-status":
    case "lease-pay":
    case "lease-complete":
    case "lease-exit":
    case "lease-default":
      if (args[0] === undefined) throw new Error(`usage: ${command} <txhash#index>`);
      if (command === "lease-status") await leaseStatus(args[0]);
      else await leaseAct(command.slice("lease-".length) as "pay" | "complete" | "exit" | "default", args[0]);
      break;
    case "fund-open":
      await fundOpen();
      break;
    case "fund-status":
      if (args[0] === undefined) throw new Error("usage: fund-status <txhash#index>");
      await fundStatus(args[0]);
      break;
    case "fund-deposit":
    case "fund-withdraw":
      if (args[0] === undefined) throw new Error(`usage: ${command} <txhash#index> <amount>`);
      await fundAct(command.slice("fund-".length) as "deposit" | "withdraw", args[0], args[1]);
      break;
    case "fund-settle":
      if (args[0] === undefined) throw new Error("usage: fund-settle <fund txhash#index> <lease script hash> <proceeds>");
      await fundSettle(args[0], args[1], args[2]);
      break;
    default:
      throw new Error(
        `Unknown command "${command}". ` +
          "Use: status | settings-init | pause | unpause | create | redeem | " +
          "lease-open | lease-pay | lease-complete | lease-exit | lease-default | lease-status | " +
          "fund-open | fund-deposit | fund-withdraw | fund-settle | fund-status",
      );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  // The ledger's own reason (e.g. a failed script or a spent input) travels in `cause`.
  for (let c = err instanceof Error ? err.cause : undefined; c !== undefined; c = c instanceof Error ? c.cause : undefined) {
    console.error("cause:", c instanceof Error ? c.message : JSON.stringify(c));
  }
  process.exit(1);
});
