"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Building2, FileSignature, FileText, Route, Wallet } from "lucide-react";
import { AppSidebar, type NavSection } from "@/components/demo/app-sidebar";
import { ContractPanel } from "@/components/demo/contract-panel";
import { FundActivity } from "@/components/demo/fund-activity";
import { EscrowPanel } from "@/components/demo/escrow-panel";
import { PortfolioPanel } from "@/components/demo/portfolio-panel";
import { PropertiesPanel } from "@/components/demo/properties-panel";
import { JourneysPanel } from "@/components/demo/journeys-panel";
import { TenantPanel } from "@/components/demo/tenant-panel";
import { Timeline } from "@/components/demo/timeline";
import { timelineEntries, type Role, type TimelineEntry } from "@/lib/demo-model";
import { friendlyError } from "@/lib/format";
import { useLocale, type Locale } from "@/lib/locale";
import {
  leaseAddresses,
  leaseSeed,
  readLease,
  readTimelineTxs,
  type LeaseView,
} from "@/lib/lease-client";

// undefined = loading, null = no lease to show.
export type LeaseState = LeaseView | null | undefined;

const SECTIONS: Record<Locale, Record<Role, NavSection[]>> = {
  es: {
    inquilino: [
      { id: "contrato", label: "Mi contrato", icon: FileText },
      { id: "documento", label: "Contrato legal", icon: FileSignature },
      { id: "actividad", label: "Actividad", icon: Activity },
      { id: "recorridos", label: "Recorridos", icon: Route },
    ],
    inversor: [
      { id: "propiedades", label: "Propiedades", icon: Building2 },
      { id: "inversion", label: "Portfolio", icon: Wallet },
      { id: "actividad", label: "Actividad", icon: Activity },
      { id: "recorridos", label: "Recorridos", icon: Route },
    ],
  },
  en: {
    inquilino: [
      { id: "contrato", label: "My lease", icon: FileText },
      { id: "documento", label: "Legal contract", icon: FileSignature },
      { id: "actividad", label: "Activity", icon: Activity },
      { id: "recorridos", label: "Journeys", icon: Route },
    ],
    inversor: [
      { id: "propiedades", label: "Properties", icon: Building2 },
      { id: "inversion", label: "Portfolio", icon: Wallet },
      { id: "actividad", label: "Activity", icon: Activity },
      { id: "recorridos", label: "Journeys", icon: Route },
    ],
  },
};

const TITLES: Record<Locale, Record<string, { title: string; lead: string }>> = {
  es: {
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
      title: "Portfolio",
      lead: "Tus cuotapartes del Fondo Aire y los contratos que financiás: cada cuota del inquilino paga alquiler.",
    },
    recorridos: {
      title: "Recorridos",
      lead: "Tres casos completos, de punta a punta, con cada paso verificable en Cardano preprod.",
    },
    actividad: { title: "Actividad", lead: "Todo lo que pasó en este contrato, verificable en Cardano." },
  },
  en: {
    contrato: {
      title: "My lease",
      lead: "Pay each installment from your wallet: part goes to rent and part stays locked in escrow in your name.",
    },
    documento: {
      title: "Legal contract",
      lead: "The rent-to-own legal agreement. All figures come straight from the Cardano contract.",
    },
    propiedades: {
      title: "Properties",
      lead: "Pilot apartments financed by the Aire Fund, each backed by its own Cardano contract.",
    },
    inversion: {
      title: "Portfolio",
      lead: "Your Aire Fund shares and the leases you finance: every tenant installment pays rent into the fund.",
    },
    recorridos: {
      title: "Journeys",
      lead: "Three complete end-to-end stories, with every step verifiable on Cardano preprod.",
    },
    actividad: { title: "Activity", lead: "Everything that happened on this lease, verifiable on Cardano." },
  },
};

/** The demo app: the investor platform at /demo, the tenant portal at /inquilino. */
export function DemoApp({ role }: { role: Role }) {
  const locale = useLocale();
  const en = locale === "en";
  const sections = SECTIONS[locale][role];
  const [active, setActive] = useState(sections[0].id);

  const [view, setView] = useState<LeaseState>(undefined);
  const [loadError, setLoadError] = useState<unknown>(null);

  const [lastTx, setLastTx] = useState<string | null>(null);
  // Fund txs this investor sent from the page, so Actividad can label them as theirs.
  const [myFundTxs, setMyFundTxs] = useState<string[]>([]);
  const onFundTx = useCallback((hash: string) => {
    setLastTx(hash);
    setMyFundTxs((prev) => [...prev, hash]);
  }, []);
  // Bumped on each confirmed payment; replays the split and amount animations.
  const [pulse, setPulse] = useState(0);
  // True once this page saw its own exit go through; otherwise an ended lease reads "closed".
  const [exited, setExited] = useState(false);
  const [txs, setTxs] = useState<string[] | null>(null);
  const [timelineError, setTimelineError] = useState<unknown>(null);

  // The timeline reads the escrow address, which exists even after the lease ended.
  const loadTimeline = useCallback(async () => {
    const addresses = leaseAddresses();
    if (addresses === null) return;
    try {
      setTxs(await readTimelineTxs(addresses.escrowAddress));
      setTimelineError(null);
    } catch (err) {
      setTimelineError(err);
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
      setLoadError(err);
      return undefined;
    }
  }, [loadTimeline]);

  // Commits a confirmed tenant payment synchronously inside the button's sweep view transition.
  const handlePaid = useCallback(
    (next: LeaseView) => {
      setView(next);
      setLoadError(null);
      setPulse((p) => p + 1);
      void loadTimeline();
    },
    [loadTimeline],
  );

  useEffect(() => {
    readLease()
      .then(setView)
      .catch((err: unknown) => setLoadError(err));
    const addresses = leaseAddresses();
    if (addresses === null) return;
    readTimelineTxs(addresses.escrowAddress)
      .then(setTxs)
      .catch((err: unknown) => setTimelineError(err));
  }, []);

  const entries: TimelineEntry[] | null =
    txs && timelineEntries(txs, view === null ? (exited ? "exit" : "closed") : null, locale);

  const configured = leaseSeed() !== null;
  const { title, lead } = TITLES[locale][active];
  const loadErrorText = loadError ? friendlyError(loadError, locale) : null;
  const timelineErrorText = timelineError ? friendlyError(timelineError, locale) : null;

  const status = loadErrorText ? (
    <p role="alert" className="rounded-2xl border border-red-300 p-6 text-sm text-red-700">
      {loadErrorText}
    </p>
  ) : !configured ? (
    <p className="rounded-2xl border p-6 text-sm">
      {en
        ? "NEXT_PUBLIC_LEASE_SEED is not configured in web/.env.local."
        : "Falta configurar NEXT_PUBLIC_LEASE_SEED en web/.env.local."}
    </p>
  ) : view === null ? (
    <p className="rounded-2xl border p-6 text-sm">
      {en
        ? "This lease has already ended (completed or the tenant exited)."
        : "Este contrato ya terminó (completado o el inquilino salió)."}
      {lastTx && (
        <>
          {" "}
          <a
            className="underline"
            href={`https://preprod.cardanoscan.io/transaction/${lastTx}`}
            target="_blank"
            rel="noreferrer"
          >
            {en ? "View latest transaction on Cardanoscan" : "Ver la última transacción en Cardanoscan"}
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
        sections={sections}
        active={active}
        onSectionChange={setActive}
      />
      <main className="flex-1 px-6 py-8 md:px-10 print:p-0">
        <p className="text-xs font-medium tracking-wide text-[#2f6aa8] uppercase print:hidden">
          {en ? "Cardano preprod demo · payments in tUSDM" : "Demo en Cardano preprod · pagos en tUSDM"}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight print:hidden">{title}</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground print:hidden">{lead}</p>

        <div className="mt-8 space-y-6">
          {active !== "inversion" && active !== "propiedades" && active !== "recorridos" && active !== "documento" && status}

          {/* Kept mounted so the wallet connection survives section switches. */}
          {leaseLive && (
            <div hidden={active !== "contrato"} className="grid gap-6 lg:grid-cols-2">
              <TenantPanel
                view={view}
                refresh={refresh}
                onTx={setLastTx}
                onPaid={handlePaid}
                onExited={() => setExited(true)}
                pulse={pulse}
              />
              <EscrowPanel view={view} pulse={pulse} />
            </div>
          )}

          {active === "inversion" && <PortfolioPanel onTx={onFundTx} />}

          {active === "documento" && <ContractPanel view={view} />}
          {active === "propiedades" && <PropertiesPanel onTx={onFundTx} />}
          {active === "recorridos" && <JourneysPanel />}
          {active === "actividad" && configured && <Timeline entries={entries} error={timelineErrorText} />}
          {active === "actividad" && role === "inversor" && <FundActivity mine={myFundTxs} />}
        </div>
      </main>
    </div>
  );
}
