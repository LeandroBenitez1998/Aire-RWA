"use client";

import { useCallback, useEffect, useState } from "react";
import { SiteHeader } from "@/components/site-header";
import { InvestorPanel } from "@/components/demo/investor-panel";
import { TenantPanel } from "@/components/demo/tenant-panel";
import { friendlyError } from "@/lib/format";
import { leaseSeed, readLease, type LeaseView } from "@/lib/lease-client";

// undefined = loading, null = no lease to show.
export type LeaseState = LeaseView | null | undefined;

export default function DemoPage() {
  const [view, setView] = useState<LeaseState>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<LeaseView | null> => {
    try {
      const next = await readLease();
      setView(next);
      setLoadError(null);
      return next;
    } catch (err) {
      setLoadError(friendlyError(err));
      return null;
    }
  }, []);

  useEffect(() => {
    readLease()
      .then(setView)
      .catch((err: unknown) => setLoadError(friendlyError(err)));
  }, []);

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

        {!configured ? (
          <p className="mt-10 rounded-2xl border p-6 text-sm">
            Falta configurar NEXT_PUBLIC_LEASE_SEED en web/.env.local.
          </p>
        ) : loadError ? (
          <p className="mt-10 rounded-2xl border border-red-300 p-6 text-sm text-red-700">
            {loadError}
          </p>
        ) : view === null ? (
          <p className="mt-10 rounded-2xl border p-6 text-sm">
            Este contrato ya terminó (completado o el inquilino salió).
          </p>
        ) : (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <TenantPanel view={view} refresh={refresh} />
            <InvestorPanel view={view} />
          </div>
        )}
      </section>
    </main>
  );
}
