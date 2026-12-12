"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { formatTusdm, friendlyError, scanUrl, shortAddress } from "@/lib/format";
import { readLease, type LeaseView } from "@/lib/lease-client";
import { LiquidGlassHelixCarousel } from "@/components/ui/liquid-glass-helix-carousel";
import { PILOTS, type Pilot } from "@/lib/pilots";

const usd = (n: number) => `USD ${n.toLocaleString("es-AR")}`;

function PilotCard({ pilot }: { pilot: Pilot }) {
  // undefined = loading, null = lease ended or not found.
  const [view, setView] = useState<LeaseView | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    readLease(undefined, pilot.seed).then(setView, (err) => setError(friendlyError(err)));
  }, [pilot.seed]);

  return (
    <article className="overflow-hidden rounded-2xl border">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- static placeholder, swapped later */}
        <img src={pilot.photos[0].src} alt={pilot.photos[0].alt} className="aspect-[8/5] w-full object-cover" />
        <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2 py-0.5 text-xs">Foto de ejemplo</span>
      </div>
      <div className="p-6">
        <h2 className="font-medium">{pilot.name}</h2>
        <p className="text-sm text-muted-foreground">
          {pilot.zone} · {pilot.description}
        </p>
        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Precio de referencia</dt>
            <dd>{usd(pilot.priceUsd)}</dd>
          </div>
          {view && (
            <>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Cuota en testnet</dt>
                <dd>{formatTusdm(view.installment)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Cuotas pagadas</dt>
                <dd>{view.paid.toString()}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Alquiler cobrado por el fondo</dt>
                <dd>{formatTusdm(view.rentTotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Ahorro del inquilino</dt>
                <dd>
                  {formatTusdm(view.equity)} de {formatTusdm(view.target)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Contrato</dt>
                <dd>
                  <a className="font-mono underline" href={scanUrl("address", view.escrowAddress)} target="_blank" rel="noreferrer">
                    {shortAddress(view.escrowAddress)}
                  </a>
                </dd>
              </div>
            </>
          )}
        </dl>
        {view === undefined && error === null && <p className="mt-4 text-sm text-muted-foreground">Leyendo el contrato en preprod…</p>}
        {view === null && <p className="mt-4 text-sm text-muted-foreground">Este contrato ya terminó.</p>}
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>
    </article>
  );
}

export function PropertiesPanel() {
  return (
    <div className="space-y-4">
      <LiquidGlassHelixCarousel
        galleries={PILOTS.map((p) => ({ label: `${p.name} · ${p.zone}`, images: p.photos }))}
        title="Fotos de los pilotos"
        className="overflow-hidden rounded-2xl"
        style={{ "--gallery-preview-height": "420px" } as CSSProperties}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {PILOTS.map((p) => (
          <PilotCard key={p.id} pilot={p} />
        ))}
      </div>
      <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
        Fotos y precios de ejemplo. Los contratos son reales en Cardano preprod y pagan el alquiler al Fondo Aire; en testnet
        los montos están escalados.
      </p>
    </div>
  );
}
