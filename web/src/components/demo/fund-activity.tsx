"use client";

import { useEffect, useState } from "react";
import { Timeline } from "@/components/demo/timeline";
import { fundTimelineEntries, type TimelineEntry } from "@/lib/demo-model";
import { friendlyError } from "@/lib/format";
import { fundAddress, leaseAddresses, readTimelineTxs } from "@/lib/lease-client";
import { useLocale } from "@/lib/locale";
import { PILOTS } from "@/lib/pilots";
import { useConnectedAddress } from "@/lib/wallet-session";

/**
 * Fund transactions, read when the Actividad tab opens. Yours are the ones this page sent (`mine`)
 * plus any the connected wallet signed, so they keep their label after a reload.
 */
export function FundActivity({ mine }: { mine: string[] }) {
  const locale = useLocale();
  const en = locale === "en";
  const [txData, setTxData] = useState<{
    fundTxs: string[];
    rent: string[];
    own: string[];
  } | null>(null);
  const [error, setError] = useState<unknown>(null);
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
      ([fundTxs, own, ...rent]) => {
        setTxData({ fundTxs, own, rent: rent.flat() });
        setError(null);
      },
      (err: unknown) => setError(err),
    );
  }, [fund, wallet]);

  if (fund === null) return null;
  const entries: TimelineEntry[] | null = txData
    ? fundTimelineEntries(
        txData.fundTxs,
        new Set(txData.rent),
        new Set([...mine, ...txData.own]),
        locale,
      )
    : null;

  return (
    <Timeline
      title={en ? "Aire Fund: investments & rent" : "Fondo Aire: inversiones y alquiler"}
      entries={entries}
      error={error ? friendlyError(error, locale) : null}
    />
  );
}
