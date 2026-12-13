"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { LiquidGlassHelixCarousel } from "@/components/ui/liquid-glass-helix-carousel";
import {
  formatTusdm,
  friendlyError,
  scanUrl,
  shortAddress,
} from "@/lib/format";
import { PilotInvest } from "@/components/demo/pilot-invest";
import { financingStatus } from "@/lib/invest";
import { fundAddress, readLease, type LeaseView } from "@/lib/lease-client";
import { useLocale, type Locale } from "@/lib/locale";
import { PILOTS, pilotCopy, type Pilot } from "@/lib/pilots";

const usd = (n: number, locale: Locale) =>
  `USD ${n.toLocaleString(locale === "en" ? "en-US" : "es-AR")}`;

// undefined = loading, null = lease ended, { error } = read error.
type RawLeaseRead = LeaseView | null | undefined | { error: unknown };
type LeaseRead = LeaseView | null | undefined | string;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-white/60">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function PilotDetails({
  pilot,
  lease,
  locale,
  onPhotos,
  onInvest,
}: {
  pilot: Pilot;
  lease: LeaseRead;
  locale: Locale;
  onPhotos: () => void;
  onInvest: () => void;
}) {
  const en = locale === "en";
  const copy = pilotCopy(pilot, locale);
  const financing = financingStatus(lease, fundAddress(), locale);

  return (
    // Open on arrival so the investor sees the numbers first; native <details> still lets them fold it.
    <details open className="group text-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 select-none">
        <span>{en ? "Details & contract" : "Datos y contrato"}</span>
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <p className="mt-3 text-white/70">{copy.description}</p>
      <dl className="mt-3 space-y-2">
        <Row label={en ? "Reference price" : "Precio de referencia"}>
          {usd(pilot.priceUsd, locale)}
        </Row>
        {typeof lease === "object" && lease !== null && (
          <>
            <Row label={en ? "Testnet installment" : "Cuota en testnet"}>
              {formatTusdm(lease.installment, locale)}
            </Row>
            <Row label={en ? "Paid installments" : "Cuotas pagadas"}>
              {lease.paid.toString()}
            </Row>
            <Row label={en ? "Next payment due" : "Próxima cuota vence"}>
              {new Date(Number(lease.due)).toLocaleDateString(en ? "en-US" : "es-AR")}
            </Row>
            <Row label={en ? "Rent to fund" : "Alquiler al fondo"}>
              {formatTusdm(lease.rentTotal, locale)}
            </Row>
            <Row label={en ? "Tenant savings" : "Ahorro del inquilino"}>
              {en
                ? `${formatTusdm(lease.equity, locale)} of ${formatTusdm(lease.target, locale)}`
                : `${formatTusdm(lease.equity, locale)} de ${formatTusdm(lease.target, locale)}`}
            </Row>
            <Row label={en ? "Contract" : "Contrato"}>
              <a
                className="font-mono underline"
                href={scanUrl("address", lease.escrowAddress)}
                target="_blank"
                rel="noreferrer"
              >
                {shortAddress(lease.escrowAddress)}
              </a>
            </Row>
          </>
        )}
      </dl>
      {lease === undefined && (
        <p className="mt-3 text-white/60">
          {en ? "Reading contract on preprod…" : "Leyendo el contrato en preprod…"}
        </p>
      )}
      {lease === null &&
        (pilot.completedTx ? (
          <p className="mt-3">
            {en
              ? "Completed · savings target reached. Keys & deed: off-chain. "
              : "Completado · meta de ahorro alcanzada. Llave y escritura: fuera de la cadena. "}
            <a
              className="underline"
              href={scanUrl("transaction", pilot.completedTx)}
              target="_blank"
              rel="noreferrer"
            >
              {en ? "View completion" : "Ver cierre"}
            </a>
          </p>
        ) : (
          <p className="mt-3 text-white/60">
            {en ? "This lease has already ended." : "Este contrato ya terminó."}
          </p>
        ))}
      {typeof lease === "string" && (
        <p className="mt-3 text-red-300">{lease}</p>
      )}
      <button
        type="button"
        className="mt-4 w-full rounded-full bg-[#2f6aa8] px-3 py-2 text-sm font-semibold text-white shadow-[0_0_18px_rgba(127,179,230,0.45)] ring-2 ring-[#7fb3e6]/70 transition hover:bg-[#3a7cc2] hover:shadow-[0_0_24px_rgba(127,179,230,0.65)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:ring-white/20"
        disabled={!financing.open}
        onClick={onInvest}
      >
        {en ? "Invest" : "Invertir"}
      </button>
      <button
        type="button"
        className="mt-2 w-full rounded-full border border-white/30 px-3 py-1.5 text-xs hover:bg-white/10"
        onClick={onPhotos}
      >
        {en ? "View full photos" : "Ver fotos completas"}
      </button>
      <p className="mt-2 text-xs text-white/60">
        {financing.open ? (en ? "Financing open" : "Financiación abierta") : financing.reason}
      </p>
    </details>
  );
}

function resolveLease(raw: RawLeaseRead, locale: Locale): LeaseRead {
  if (raw && typeof raw === "object" && "error" in raw) {
    return friendlyError(raw.error, locale);
  }
  return raw;
}

export function PropertiesPanel({ onTx }: { onTx?: (hash: string) => void }) {
  const locale = useLocale();
  const en = locale === "en";
  const [rawLeases, setRawLeases] = useState<Record<string, RawLeaseRead>>({});
  const [investing, setInvesting] = useState<string | null>(null);
  const [shown, setShown] = useState<Pilot | null>(null);
  const photos = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (shown && !photos.current?.open) photos.current?.showModal();
  }, [shown]);

  useEffect(() => {
    for (const pilot of PILOTS) {
      readLease(undefined, pilot.seed).then(
        (view) => setRawLeases((prev) => ({ ...prev, [pilot.id]: view })),
        (err) => setRawLeases((prev) => ({ ...prev, [pilot.id]: { error: err } })),
      );
    }
  }, []);

  // Residents of the open leases: their wallets do not invest in the fund that finances their home.
  const tenants = PILOTS.flatMap((p) => {
    const l = resolveLease(rawLeases[p.id], locale);
    return typeof l === "object" && l !== null
      ? [{ name: pilotCopy(p, locale).name, resident: l.resident }]
      : [];
  });

  const shownCopy = shown ? pilotCopy(shown, locale) : null;

  return (
    <div className="space-y-4">
      <LiquidGlassHelixCarousel
        galleries={PILOTS.map((p) => {
          const copy = pilotCopy(p, locale);
          const lease = resolveLease(rawLeases[p.id], locale);
          return {
            label: `${copy.name} · ${copy.zone}`,
            images: copy.photos,
            details: (
              <PilotDetails
                pilot={p}
                lease={lease}
                locale={locale}
                onPhotos={() => setShown(p)}
                onInvest={() => setInvesting(p.id)}
              />
            ),
            overlay: (() => {
              if (investing !== p.id || typeof lease !== "object" || lease === null) return undefined;
              return (
                <PilotInvest pilot={p} lease={lease} tenants={tenants} onClose={() => setInvesting(null)} onTx={onTx} />
              );
            })(),
          };
        })}
        title={en ? "Choose a property" : "Elegí una vivienda"}
        loop
        className="overflow-hidden rounded-2xl"
        style={
          {
            "--gallery-preview-height": "min(78svh, 760px)",
            // Aire brand blues instead of the component's dark teal; it reads these vars.
            "--lghelix-deck-air": "#2f6aa8",
            "--lghelix-deck-dark": "#0b2547",
            "--lghelix-surface": "#123a6b",
          } as CSSProperties
        }
      />
      {/* Outside the carousel: an open deck unmounts when its tour hands off. Escape and the backdrop close it. */}
      <dialog
        ref={photos}
        aria-label={shownCopy ? (en ? `Photos of ${shownCopy.name}` : `Fotos de ${shownCopy.name}`) : undefined}
        onClose={() => setShown(null)}
        className="m-auto max-h-[92svh] w-[min(960px,94vw)] rounded-2xl bg-neutral-950 p-0 text-white backdrop:bg-black/80"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        {shownCopy && (
          <>
            <div className="sticky top-0 flex items-center justify-between bg-neutral-950/90 px-5 py-3 backdrop-blur">
              <p className="font-medium">
                {shownCopy.name} · {shownCopy.zone}
              </p>
              <button
                type="button"
                className="text-sm underline"
                onClick={() => photos.current?.close()}
              >
                {en ? "Close" : "Cerrar"}
              </button>
            </div>
            <div className="space-y-4 px-5 pb-5">
              {shownCopy.photos.map((photo) => (
                <figure key={photo.src}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- local static photo shown at natural size */}
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    className="mx-auto max-h-[80svh] w-auto rounded-xl object-contain"
                    loading="lazy"
                  />
                  <figcaption className="mt-2 text-center text-sm text-white/70">
                    {photo.title}
                  </figcaption>
                </figure>
              ))}
            </div>
          </>
        )}
      </dialog>
      <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
        {en
          ? "Open a property to view its photos and contract. Photos and prices are illustrative; contracts are live on Cardano preprod and pay rent into the Aire Fund with testnet-scaled amounts."
          : "Abrí una propiedad para ver sus fotos y su contrato. Fotos y precios ilustrativos; los contratos son reales en Cardano preprod y pagan el alquiler al Fondo Aire, con montos escalados en testnet."}
      </p>
    </div>
  );
}
