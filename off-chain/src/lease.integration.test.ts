import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";
import { deserializeAddress, MeshWallet, YaciProvider } from "@meshsdk/core";
import type { BuiltTx } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
import { FundContract, sharesFor } from "./fund.js";
import { ADA, equityShare, LeaseContract } from "./lease.js";
import { resolveNetwork, waitForTx, waitUntil } from "./node.js";
import { launchSettings, ProtocolSettings } from "./settings.js";

// End-to-end lease flow on a local Yaci devnet, gated exactly like
// contract.integration.test.ts: runs only when INDEXER_URL is set and a
// blueprint is bundled. One wallet plays resident, operator and treasury; the
// validator still checks every signature and output it requires.

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const canRun = indexerUrl !== "" && hasBundledBlueprint();

async function submit(provider: YaciProvider, built: BuiltTx): Promise<string> {
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash);
  return built.txHash;
}

// The devnet faucet answers HTTP 500 while another test file tops up at the
// same time (vitest runs files in parallel): retry a few times.
async function topup(provider: YaciProvider, address: string, ada: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await provider.addressTopup(address, ada);
    } catch (err) {
      if (attempt >= 10) throw err;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

async function newWallet(provider: YaciProvider): Promise<{ wallet: MeshWallet; address: string }> {
  const brewed = MeshWallet.brew();
  const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
  const wallet = new MeshWallet({
    networkId: 0,
    fetcher: provider,
    submitter: provider,
    key: { type: "mnemonic", words },
  });
  await wallet.init();
  const address = await wallet.getChangeAddress();
  await topup(provider, address, "10"); // collateral
  await topup(provider, address, "10000");
  for (let i = 0; (await provider.fetchAddressUTxOs(address)).length < 2; i++) {
    if (i > 60) throw new Error("faucet funds never arrived");
    await new Promise((r) => setTimeout(r, 1000));
  }
  return { wallet, address };
}

async function balance(provider: YaciProvider, address: string, unit: string): Promise<bigint> {
  const utxos = await provider.fetchAddressUTxOs(address);
  return utxos.reduce(
    (sum, u) => sum + BigInt(u.output.amount.find((a) => a.unit === unit)?.quantity ?? "0"),
    0n,
  );
}

const ONE_HOUR = 3_600_000n;

function keyOf(address: string): string {
  return deserializeAddress(address).pubKeyHash;
}

(canRun ? describe : describe.skip)("Lease on a Yaci devnet", () => {
  it("pause scenario: pay, pause blocks payment, resident exits while paused; then complete", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);
    // Operator: opens leases, receives rent and pays installments on the
    // resident's behalf. Resident: a separate wallet that co-signs and exits.
    const operator = await newWallet(provider);
    const resident = await newWallet(provider);

    const network = await resolveNetwork(
      { network: "preview", networkId: 0, provider: { kind: "yaci", url: indexerUrl, adminUrl } },
      provider,
    );
    const launch = await launchSettings({ provider, wallet: operator.wallet, network, applyDelay: 0 });
    await submit(provider, launch.built);
    const settings = new ProtocolSettings({
      provider,
      wallet: operator.wallet,
      network,
      deployment: launch.deployment,
    });
    const setPaused = async (paused: boolean) => {
      const proposal = await settings.proposePaused(paused);
      await submit(provider, proposal.built);
      await waitUntil(provider, proposal.applyAfter);
      await submit(provider, await settings.apply());
    };

    const common = { provider, network, settings: settings.ref, payAsset: ADA };
    const asOperator = new LeaseContract({ ...common, wallet: operator.wallet });
    const asResident = new LeaseContract({ ...common, wallet: resident.wallet });
    const terms = {
      residentAddress: resident.address,
      operatorAddress: operator.address,
      treasuryAddress: operator.address,
      installment: 10_000_000n,
      equityBps: 2500n,
      equityTarget: 10_000_000n, // four payments of 2.5 ADA equity
      period: ONE_HOUR,
    };
    const e = equityShare(terms);
    const openLease = async () => {
      const opened = await asOperator.open(terms);
      await opened.built.sign({ signers: [operator.wallet, resident.wallet] });
      await opened.built.submit();
      await waitForTx(provider, opened.built.txHash);
      return opened.seed;
    };

    // 1-3. Open, then the operator pays two installments for the resident.
    const a = await openLease();
    await submit(provider, await asOperator.pay(a));
    await submit(provider, await asOperator.pay(a));
    const paid = await asOperator.findLease(a);
    expect(paid?.datum.paid).toBe(2n);
    expect(paid?.datum.equity).toBe(2n * e);
    expect(await balance(provider, resident.address, paid!.scripts.equityUnit)).toBe(2n * e);

    // 4-5. Admin pauses: the next payment is refused, the lease is untouched.
    await setPaused(true);
    await expect(asOperator.pay(a).then((b) => submit(provider, b))).rejects.toThrow();
    expect((await asOperator.findLease(a))?.datum.paid).toBe(2n);

    // 6. The resident exits while paused and burns every equity token.
    const exit = await asResident.exit(a);
    await exit.sign({ signers: [resident.wallet] });
    await exit.submit();
    await waitForTx(provider, exit.txHash);
    expect(await asOperator.findLease(a)).toBeUndefined();
    expect(await balance(provider, resident.address, paid!.scripts.equityUnit)).toBe(0n);

    // 7. Unpause; a second lease pays up to the target and completes.
    await setPaused(false);
    const b = await openLease();
    for (let i = 0; i < 4; i++) await submit(provider, await asOperator.pay(b));
    expect((await asOperator.findLease(b))?.datum.equity).toBe(4n * e);
    const done = await asOperator.complete(b);
    await done.sign({ signers: [operator.wallet, resident.wallet] });
    await done.submit();
    await waitForTx(provider, done.txHash);
    expect(await asOperator.findLease(b)).toBeUndefined();
  }, 900_000);

  it("fund journey: pay grows the fund state in one tx; paused deposit fails; state grows again", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);
    const operator = await newWallet(provider);
    const resident = await newWallet(provider);
    const investor = await newWallet(provider);
    const network = await resolveNetwork(
      { network: "preview", networkId: 0, provider: { kind: "yaci", url: indexerUrl, adminUrl } },
      provider,
    );
    const launch = await launchSettings({ provider, wallet: operator.wallet, network, applyDelay: 0 });
    await submit(provider, launch.built);
    const settings = new ProtocolSettings({ provider, wallet: operator.wallet, network, deployment: launch.deployment });
    const setPaused = async (paused: boolean) => {
      const proposal = await settings.proposePaused(paused);
      await submit(provider, proposal.built);
      await waitUntil(provider, proposal.applyAfter);
      await submit(provider, await settings.apply());
    };

    // Fund (ADA on the devnet), first deposit by a separate investor wallet.
    const fundCommon = {
      provider,
      network,
      payAsset: ADA,
      settings: settings.ref,
      managers: [keyOf(operator.address)],
      threshold: 1,
    };
    const asInvestor = new FundContract({ ...fundCommon, wallet: investor.wallet });
    const opened = await asInvestor.open();
    await submit(provider, opened.built);
    const fundSeed = opened.seed;
    await submit(provider, await asInvestor.deposit(fundSeed, 10_000_000n));
    const before = (await asInvestor.read(fundSeed))!;
    expect(before.shares).toBe(10_000_000n);

    // A lease whose treasury is the fund: each Pay spends the lease and the
    // fund state together and grows the state by exactly the rent.
    const fundScript = asInvestor.getScripts(fundSeed).script;
    const leaseCommon = { provider, network, settings: settings.ref, payAsset: ADA, fundScript };
    const asOperator = new LeaseContract({ ...leaseCommon, wallet: operator.wallet });
    const terms = {
      residentAddress: resident.address,
      operatorAddress: operator.address,
      treasuryAddress: opened.address,
      installment: 4_000_000n,
      equityBps: 2500n,
      equityTarget: 3_000_000n,
      period: ONE_HOUR,
    };
    const rent = terms.installment - equityShare(terms);
    const lease = await asOperator.open(terms);
    await lease.built.sign({ signers: [operator.wallet, resident.wallet] });
    await lease.built.submit();
    await waitForTx(provider, lease.built.txHash);

    const leaseBefore = (await asOperator.findLease(lease.seed))!;
    const paid = await submit(provider, await asOperator.pay(lease.seed));
    const after = (await asInvestor.read(fundSeed))!;
    expect(after.assets).toBe(before.assets + rent);
    expect(after.shares).toBe(before.shares);
    // One transaction consumed both the lease and the fund state.
    expect(after.state.input.txHash).toBe(paid);
    expect((await asOperator.findLease(lease.seed))!.utxo.input.txHash).toBe(paid);
    expect(leaseBefore.utxo.input.txHash).not.toBe(paid);

    // Paused: a deposit is refused (and so is a lease payment); nothing moves.
    await setPaused(true);
    await expect(asInvestor.deposit(fundSeed, 5_000_000n).then((b) => submit(provider, b))).rejects.toThrow();
    await expect(asOperator.pay(lease.seed).then((b) => submit(provider, b))).rejects.toThrow();
    expect((await asInvestor.read(fundSeed))!.assets).toBe(after.assets);

    // Unpaused: the next installment grows the state again, shares unchanged.
    await setPaused(false);
    await submit(provider, await asOperator.pay(lease.seed));
    const again = (await asInvestor.read(fundSeed))!;
    expect(again.assets).toBe(after.assets + rent);
    expect(again.shares).toBe(before.shares);
  }, 900_000);

  it("deploy journey: 2-of-3 managers pay the seller at Open; price holds; one signature is refused; Settle", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);
    const operator = await newWallet(provider);
    const resident = await newWallet(provider);
    const investor = await newWallet(provider);
    const seller = await newWallet(provider);
    const [m1, m2, m3] = await Promise.all([newWallet(provider), newWallet(provider), newWallet(provider)]);
    const network = await resolveNetwork(
      { network: "preview", networkId: 0, provider: { kind: "yaci", url: indexerUrl, adminUrl } },
      provider,
    );
    const launch = await launchSettings({ provider, wallet: operator.wallet, network, applyDelay: 0 });
    await submit(provider, launch.built);
    const settings = new ProtocolSettings({ provider, wallet: operator.wallet, network, deployment: launch.deployment });

    const managers = [m1!, m2!, m3!];
    const fundCommon = {
      provider,
      network,
      payAsset: ADA,
      settings: settings.ref,
      managers: managers.map((m) => keyOf(m.address)),
      threshold: 2,
    };
    const asInvestor = new FundContract({ ...fundCommon, wallet: investor.wallet });
    const opened = await asInvestor.open();
    await submit(provider, opened.built);
    const fundSeed = opened.seed;
    await submit(provider, await asInvestor.deposit(fundSeed, 20_000_000n));
    // In an ADA fund the state's min-ADA is part of the cash (spec/fund.md).
    const cash = (await asInvestor.read(fundSeed))!.assets;

    const fundScript = asInvestor.getScripts(fundSeed).script;
    const asOperator = new LeaseContract({ provider, network, settings: settings.ref, payAsset: ADA, fundScript, wallet: operator.wallet });
    const terms = {
      residentAddress: resident.address,
      operatorAddress: operator.address,
      treasuryAddress: opened.address,
      installment: 4_000_000n,
      equityBps: 2500n,
      equityTarget: 12_000_000n,
      period: ONE_HOUR,
      principal: 12_000_000n,
      sellerAddress: seller.address,
    };

    // One manager is not enough: the fund refuses the Deploy.
    const lonely = await asOperator.open({ ...terms, managerSigners: [keyOf(m1!.address)] }).catch((e: unknown) => e);
    if (!(lonely instanceof Error)) {
      await lonely.built.sign({ signers: [operator.wallet, resident.wallet, m1!.wallet] });
      await expect(lonely.built.submit()).rejects.toThrow();
    }
    expect((await asInvestor.read(fundSeed))!.assets).toBe(cash);

    // Two of three: the seller is paid from the fund's cash in the lease's Open.
    const sellerBefore = await balance(provider, seller.address, "lovelace");
    const lease = await asOperator.open({ ...terms, managerSigners: [keyOf(m1!.address), keyOf(m3!.address)] });
    await lease.built.sign({ signers: [operator.wallet, resident.wallet, m1!.wallet, m3!.wallet] });
    await lease.built.submit();
    await waitForTx(provider, lease.built.txHash);
    const leaseHash = asOperator.getScripts(lease.seed).policyId;
    const deployed = (await asInvestor.read(fundSeed))!;
    expect(deployed.assets).toBe(cash - 12_000_000n);
    expect(deployed.positions).toEqual([[leaseHash, 12_000_000n]]);
    expect(deployed.shares).toBe(20_000_000n);
    expect((await balance(provider, seller.address, "lovelace")) - sellerBefore).toBe(12_000_000n);
    expect((await asOperator.findLease(lease.seed))!.datum.principal).toBe(12_000_000n);

    // The share price held: a deposit is priced at cash + deployed, the same
    // value as before the Deploy.
    const minted = sharesFor(10_000_000n, cash, 20_000_000n);
    await submit(provider, await asInvestor.deposit(fundSeed, 10_000_000n));
    expect((await asInvestor.read(fundSeed))!.shares).toBe(20_000_000n + minted);

    // Settle: the home sold for 15; managers 2 and 3 sign; the position closes.
    const settle = await new FundContract({ ...fundCommon, wallet: operator.wallet }).settle(
      fundSeed,
      leaseHash,
      15_000_000n,
      [keyOf(m2!.address), keyOf(m3!.address)],
    );
    await settle.sign({ signers: [operator.wallet, m2!.wallet, m3!.wallet] });
    await settle.submit();
    await waitForTx(provider, settle.txHash);
    const settled = (await asInvestor.read(fundSeed))!;
    expect(settled.assets).toBe(cash - 12_000_000n + 10_000_000n + 15_000_000n);
    expect(settled.positions).toEqual([]);
    expect(settled.shares).toBe(20_000_000n + minted);
  }, 900_000);
});
