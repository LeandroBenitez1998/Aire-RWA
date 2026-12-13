"use client";

import { useEffect, useState } from "react";
import { Timeline } from "@/components/demo/timeline";
import { fundTimelineEntries, type TimelineEntry } from "@/lib/demo-model";
import { friendlyError } from "@/lib/format";
import { fundAddress, leaseAddresses, readTimelineTxs } from "@/lib/lease-client";
import { PILOTS } from "@/lib/pilots";

/** Fund transactions, read when the Actividad tab opens. `mine` are the investor's txs from this page. */
export function FundActivity({ mine }: { mine: string[] }) {
  const [entries, setEntries] = useState<TimelineEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fund = fundAddress();

  useEffect(() => {
    if (fund === null) return;
    // Rent txs touch both the fund and a lease escrow: the demo lease and every pilot.
    const escrows = [leaseAddresses(), ...PILOTS.map((p) => leaseAddresses(p.seed))]
      .filter((a) => a !== null)
      .map((a) => a.escrowAddress);
    Promise.all([readTimelineTxs(fund), ...escrows.map(readTimelineTxs)]).then(
      ([fundTxs, ...rent]) => setEntries(fundTimelineEntries(fundTxs, new Set(rent.flat()), new Set(mine))),
      (err: unknown) => setError(friendlyError(err)),
    );
  }, [fund, mine]);

  if (fund === null) return null;
  return <Timeline title="Fondo Aire: inversiones y alquiler" entries={entries} error={error} />;
}
