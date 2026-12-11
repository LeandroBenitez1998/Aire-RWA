"use client";

import { useCallback, useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { EscrowPanel } from "@/components/demo/escrow-panel";
import { InvestorPanel } from "@/components/demo/investor-panel";
import { TenantPanel } from "@/components/demo/tenant-panel";
import { Timeline } from "@/components/demo/timeline";
import { timelineEntries, type TimelineEntry } from "@/lib/demo-model";
import { friendlyError } from "@/lib/format";
import {
  leaseAddresses,
  leaseSeed,
  readLease,
  readTimelineTxs,
  type LeaseView,
} from "@/lib/lease-client";

// undefined = loading, null = no lease to show.
export type LeaseState = LeaseView | null | undefined;

export default function DemoPage() {
  const [view, setView] = useState<LeaseState>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [lastTx, setLastTx] = useState<string | null>(null);
  // Bumped on each confirmed payment; replays the split and amount animations.
  const [pulse, setPulse] = useState(0);
  // True once this page saw its own exit go through; otherwise an ended lease reads "closed".
  const [exited, setExited] = useState(false);
  const [txs, setTxs] = useState<string[] | null>(null);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  // The timeline reads the escrow address, which exists even after the lease ended.
  const loadTimeline = useCallback(async () => {
    const addresses = leaseAddresses();
    if (addresses === null) return;
    try {
      setTxs(await readTimelineTxs(addresses.escrowAddress));
      setTimelineError(null);
    } catch (err) {
      setTimelineError(friendlyError(err));
    }
  }, []);

  // undefined = the read failed (keep the last view; the error shows as a banner).
  const refresh = useCallback(async (): Promise<LeaseView | null | undefined> => {
    try {
      const next = await readLease();
      setView(next);
      setLoadError(null);
      void loadTimeline();
      return next;
    } catch (err) {
      setLoadError(friendlyError(err));
      return undefined;
    }
  }, [loadTimeline]);

  useEffect(() => {
    readLease()
      .then(setView)
      .catch((err: unknown) => setLoadError(friendlyError(err)));
    const addresses = leaseAddresses();
    if (addresses === null) return;
    readTimelineTxs(addresses.escrowAddress)
      .then(setTxs)
      .catch((err: unknown) => setTimelineError(friendlyError(err)));
  }, []);

  const entries: TimelineEntry[] | null =
    txs && timelineEntries(txs, view === null ? (exited ? "exit" : "closed") : null);

  const configured = leaseSeed() !== null;

  return (
    <main className="flex-1">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-6 pt-28 pb-24">
        <p className="text-xs font-medium tracking-wide text-[#2f6aa8] uppercase">
          Demo en Cardano preprod · pagos en tUSDM
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">
          Una cuota, dos miradas
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          El inquilino paga desde su wallet: una parte es alquiler para el
          inversor y otra queda en escrow como participación a su nombre.
        </p>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          Caso real de nuestra validación: un monoambiente de USD 40.000 en el
          conurbano oeste, cuyo dueño ya intentaba venderlo con opción a compra,
          a mano.
        </p>

        {loadError && (
          <p role="alert" className="mt-10 rounded-2xl border border-red-300 p-6 text-sm text-red-700">
            {loadError}
          </p>
        )}
        {!configured ? (
          <p className="mt-10 rounded-2xl border p-6 text-sm">
            Falta configurar NEXT_PUBLIC_LEASE_SEED en web/.env.local.
          </p>
        ) : view === null ? (
          <p className="mt-10 rounded-2xl border p-6 text-sm">
            Este contrato ya terminó (completado o el inquilino salió).
            {lastTx && (
              <>
                {" "}
                <a
                  className="underline"
                  href={`https://preprod.cardanoscan.io/transaction/${lastTx}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver la última transacción en Cardanoscan
                </a>
              </>
            )}
          </p>
        ) : (
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            <TenantPanel
              view={view}
              refresh={refresh}
              onTx={setLastTx}
              onPaid={() => setPulse((p) => p + 1)}
              onExited={() => setExited(true)}
              pulse={pulse}
            />
            <EscrowPanel view={view} pulse={pulse} />
            <InvestorPanel view={view} pulse={pulse} />
          </div>
        )}
        {configured && <Timeline entries={entries} error={timelineError} />}
      </section>
    </main>
  );
}
