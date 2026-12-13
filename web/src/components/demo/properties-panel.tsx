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
import { PILOTS, type Pilot } from "@/lib/pilots";

const usd = (n: number) => `USD ${n.toLocaleString("es-AR")}`;

// undefined = loading, null = lease ended, string = read error.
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
  onPhotos,
  onInvest,
}: {
  pilot: Pilot;
  lease: LeaseRead;
  onPhotos: () => void;
  onInvest: () => void;
}) {
  const financing = financingStatus(lease, fundAddress());
  return (
    // Open on arrival so the investor sees the numbers first; native <details> still lets them fold it.
    <details open className="group text-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 select-none">
        <span>Datos y contrato</span>
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <p className="mt-3 text-white/70">{pilot.description}</p>
      <dl className="mt-3 space-y-2">
        <Row label="Precio de referencia">{usd(pilot.priceUsd)}</Row>
        {typeof lease === "object" && lease !== null && (
          <>
            <Row label="Cuota en testnet">{formatTusdm(lease.installment)}</Row>
            <Row label="Cuotas pagadas">{lease.paid.toString()}</Row>
            <Row label="Próxima cuota vence">{new Date(Number(lease.due)).toLocaleDateString("es-AR")}</Row>
            <Row label="Alquiler al fondo">{formatTusdm(lease.rentTotal)}</Row>
            <Row label="Ahorro del inquilino">
              {formatTusdm(lease.equity)} de {formatTusdm(lease.target)}
            </Row>
            <Row label="Contrato">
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
        <p className="mt-3 text-white/60">Leyendo el contrato en preprod…</p>
      )}
      {lease === null &&
        (pilot.completedTx ? (
          <p className="mt-3">
            Completado · meta de ahorro alcanzada. Llave y escritura: fuera de la cadena.{" "}
            <a
              className="underline"
              href={scanUrl("transaction", pilot.completedTx)}
              target="_blank"
              rel="noreferrer"
            >
              Ver cierre
            </a>
          </p>
        ) : (
          <p className="mt-3 text-white/60">Este contrato ya terminó.</p>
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
        Invertir
      </button>
      <button
        type="button"
        className="mt-2 w-full rounded-full border border-white/30 px-3 py-1.5 text-xs hover:bg-white/10"
        onClick={onPhotos}
      >
        Ver fotos completas
      </button>
      <p className="mt-2 text-xs text-white/60">{financing.open ? "Financiación abierta" : financing.reason}</p>
    </details>
  );
}

export function PropertiesPanel({ onTx }: { onTx?: (hash: string) => void }) {
  const [leases, setLeases] = useState<Record<string, LeaseRead>>({});
  const [investing, setInvesting] = useState<string | null>(null);
  const [shown, setShown] = useState<Pilot | null>(null);
  const photos = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (shown && !photos.current?.open) photos.current?.showModal();
  }, [shown]);

  useEffect(() => {
    for (const pilot of PILOTS) {
      readLease(undefined, pilot.seed).then(
        (view) => setLeases((prev) => ({ ...prev, [pilot.id]: view })),
        (err) =>
          setLeases((prev) => ({ ...prev, [pilot.id]: friendlyError(err) })),
      );
    }
  }, []);

  // Residents of the open leases: their wallets do not invest in the fund that finances their home.
  const tenants = PILOTS.flatMap((p) => {
    const l = leases[p.id];
    return typeof l === "object" && l !== null ? [{ name: p.name, resident: l.resident }] : [];
  });

  return (
    <div className="space-y-4">
      <LiquidGlassHelixCarousel
        galleries={PILOTS.map((p) => ({
          label: `${p.name} · ${p.zone}`,
          images: p.photos,
          details: (
            <PilotDetails
              pilot={p}
              lease={leases[p.id]}
              onPhotos={() => setShown(p)}
              onInvest={() => setInvesting(p.id)}
            />
          ),
          overlay: (() => {
            const lease = leases[p.id];
            if (investing !== p.id || typeof lease !== "object" || lease === null) return undefined;
            return (
              <PilotInvest pilot={p} lease={lease} tenants={tenants} onClose={() => setInvesting(null)} onTx={onTx} />
            );
          })(),
        }))}
        title="Elegí una vivienda"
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
        aria-label={shown ? `Fotos de ${shown.name}` : undefined}
        onClose={() => setShown(null)}
        className="m-auto max-h-[92svh] w-[min(960px,94vw)] rounded-2xl bg-neutral-950 p-0 text-white backdrop:bg-black/80"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      >
        {shown && (
          <>
            <div className="sticky top-0 flex items-center justify-between bg-neutral-950/90 px-5 py-3 backdrop-blur">
              <p className="font-medium">
                {shown.name} · {shown.zone}
              </p>
              <button
                type="button"
                className="text-sm underline"
                onClick={() => photos.current?.close()}
              >
                Cerrar
              </button>
            </div>
            <div className="space-y-4 px-5 pb-5">
              {shown.photos.map((photo) => (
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
        Abrí una propiedad para ver sus fotos y su contrato. Fotos y precios
        ilustrativos; los contratos son reales en Cardano preprod y pagan el
        alquiler al Fondo Aire, con montos escalados en testnet.
      </p>
    </div>
  );
}
