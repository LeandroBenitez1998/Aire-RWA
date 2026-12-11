import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";
import { MeshWallet, YaciProvider } from "@meshsdk/core";
import type { BuiltTx } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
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
  await provider.addressTopup(address, "10"); // collateral
  await provider.addressTopup(address, "10000");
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
});
