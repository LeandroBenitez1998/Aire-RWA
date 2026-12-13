"use client";

import { useEffect, useState } from "react";
import { Timeline } from "@/components/demo/timeline";
import { fundTimelineEntries, type TimelineEntry } from "@/lib/demo-model";
import { friendlyError } from "@/lib/format";
import { fundAddress, leaseAddresses, readTimelineTxs } from "@/lib/lease-client";
import { PILOTS } from "@/lib/pilots";
import { useConnectedAddress } from "@/lib/wallet-session";

/**
 * Fund transactions, read when the Actividad tab opens. Yours are the ones this page sent (`mine`)
 * plus any the connected wallet signed, so they keep their label after a reload.
 */
export function FundActivity({ mine }: { mine: string[] }) {
  const [entries, setEntries] = useState<TimelineEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fund = fundAddress();
  const wallet = useConnectedAddress();

  useEffect(() => {
    if (fund === null) return;
    // Rent txs touch both the fund and a lease escrow: the demo lease and every pilot.
    const escrows = [leaseAddresses(), ...PILOTS.map((p) => leaseAddresses(p.seed))]
      .filter((a) => a !== null)
      .map((a) => a.escrowAddress);
    // ponytail: the wallet's latest 100 txs (one Blockfrost page); page further if investors trade more.
    const walletTxs = wallet ? readTimelineTxs(wallet, "desc") : Promise.resolve<string[]>([]);
    Promise.all([readTimelineTxs(fund), walletTxs, ...escrows.map((a) => readTimelineTxs(a))]).then(
      ([fundTxs, own, ...rent]) =>
        setEntries(fundTimelineEntries(fundTxs, new Set(rent.flat()), new Set([...mine, ...own]))),
      (err: unknown) => setError(friendlyError(err)),
    );
  }, [fund, mine, wallet]);

  if (fund === null) return null;
  return <Timeline title="Fondo Aire: inversiones y alquiler" entries={entries} error={error} />;
}
