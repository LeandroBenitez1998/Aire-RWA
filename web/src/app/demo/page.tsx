"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Activity, Building2, FileSignature, FileText, Route, Sprout, Wallet } from "lucide-react";
import { AppSidebar, type NavSection } from "@/components/demo/app-sidebar";
import { ContractPanel } from "@/components/demo/contract-panel";
import { FundPanel } from "@/components/demo/fund-panel";
import { EscrowPanel } from "@/components/demo/escrow-panel";
import { InvestorPanel } from "@/components/demo/investor-panel";
import { PropertiesPanel } from "@/components/demo/properties-panel";
import { JourneysPanel } from "@/components/demo/journeys-panel";
import { TenantPanel } from "@/components/demo/tenant-panel";
import { Timeline } from "@/components/demo/timeline";
import { parseRole, timelineEntries, type Role, type TimelineEntry } from "@/lib/demo-model";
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

const SECTIONS: Record<Role, NavSection[]> = {
  inquilino: [
    { id: "contrato", label: "Mi contrato", icon: FileText },
    { id: "documento", label: "Contrato legal", icon: FileSignature },
    { id: "actividad", label: "Actividad", icon: Activity },
    { id: "recorridos", label: "Recorridos", icon: Route },
  ],
  inversor: [
    { id: "propiedades", label: "Propiedades", icon: Building2 },
    { id: "inversion", label: "Mi inversión", icon: Wallet },
    { id: "micro", label: "Invertí desde poco", icon: Sprout },
    { id: "actividad", label: "Actividad", icon: Activity },
    { id: "recorridos", label: "Recorridos", icon: Route },
  ],
};

const TITLES: Record<string, { title: string; lead: string }> = {
  contrato: {
    title: "Mi contrato",
    lead: "Pagás la cuota desde tu wallet: una parte es alquiler y otra queda en escrow a tu nombre.",
  },
  documento: {
    title: "Contrato legal",
    lead: "El texto del alquiler con opción de compra. Los montos salen del contrato en Cardano.",
  },
  propiedades: {
    title: "Propiedades",
    lead: "Las viviendas piloto que financia el Fondo Aire, con su contrato en Cardano.",
  },
  inversion: {
    title: "Mi inversión",
    lead: "Cada cuota del inquilino te paga el alquiler; su ahorro queda bloqueado en el contrato.",
  },
  micro: { title: "Invertí desde poco", lead: "Un fondo en tUSDM que cobra el alquiler de los contratos Aire." },
  recorridos: {
    title: "Recorridos",
    lead: "Tres casos completos, de punta a punta, con cada paso verificable en Cardano preprod.",
  },
  actividad: { title: "Actividad", lead: "Todo lo que pasó en este contrato, verificable en Cardano." },
};

// useSearchParams needs a Suspense boundary for the static build.
export default function DemoRoute() {
  return (
    <Suspense>
      <DemoPage />
    </Suspense>
  );
}

function DemoPage() {
  const router = useRouter();
  const role = parseRole(useSearchParams().get("rol"));
  const sections = SECTIONS[role];
  const [picked, setPicked] = useState<string | null>(null);
  // A section from the other role (after a switch) falls back to the role's first screen.
  const active = sections.some((x) => x.id === picked) ? (picked as string) : sections[0].id;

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
  const { title, lead } = TITLES[active];

  function changeRole(next: Role) {
    setPicked(null);
    router.replace(`/demo?rol=${next}`, { scroll: false });
  }

  const status = loadError ? (
    <p role="alert" className="rounded-2xl border border-red-300 p-6 text-sm text-red-700">
      {loadError}
    </p>
  ) : !configured ? (
    <p className="rounded-2xl border p-6 text-sm">
      Falta configurar NEXT_PUBLIC_LEASE_SEED en web/.env.local.
    </p>
  ) : view === null ? (
    <p className="rounded-2xl border p-6 text-sm">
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
  ) : null;
  const leaseLive = configured && view !== null;

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <AppSidebar
        role={role}
        onRoleChange={changeRole}
        sections={sections}
        active={active}
        onSectionChange={setPicked}
      />
      <main className="flex-1 px-6 py-8 md:px-10 print:p-0">
        <p className="text-xs font-medium tracking-wide text-[#2f6aa8] uppercase print:hidden">
          Demo en Cardano preprod · pagos en tUSDM
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight print:hidden">{title}</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground print:hidden">{lead}</p>

        <div className="mt-8 space-y-6">
          {active !== "micro" && active !== "propiedades" && active !== "recorridos" && active !== "documento" && status}

          {/* Kept mounted so the wallet connection survives role switches. */}
          {leaseLive && (
            <div hidden={active !== "contrato"} className="grid gap-6 lg:grid-cols-2">
              <TenantPanel
                view={view}
                refresh={refresh}
                onTx={setLastTx}
                onPaid={() => setPulse((p) => p + 1)}
                onExited={() => setExited(true)}
                pulse={pulse}
              />
              <EscrowPanel view={view} pulse={pulse} />
            </div>
          )}

          {/* Mounted on show, so the rent animation plays when switching from the tenant. */}
          {leaseLive && active === "inversion" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <InvestorPanel view={view} pulse={pulse} />
              <EscrowPanel view={view} pulse={pulse} />
            </div>
          )}

          {active === "documento" && <ContractPanel view={view} />}
          {active === "propiedades" && <PropertiesPanel />}
          {active === "recorridos" && <JourneysPanel />}
          {active === "micro" && <FundPanel lease={view ?? null} onTx={setLastTx} />}
          {active === "actividad" && configured && <Timeline entries={entries} error={timelineError} />}
        </div>
      </main>
    </div>
  );
}
