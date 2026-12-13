"use client";

import { formatTusdm, scanUrl, shortAddress } from "@/lib/format";
import { useLocale } from "@/lib/locale";
import type { LeaseState } from "@/components/demo/demo-app";

// The contract itself: what it holds and the tokens it issued, both verifiable.
export function EscrowPanel({
  view,
  pulse,
}: {
  view: LeaseState;
  pulse: number;
}) {
  const locale = useLocale();
  const en = locale === "en";

  return (
    <article className="rounded-2xl border border-[#8cbfe8] bg-[#8cbfe8]/10 p-6">
      <h2 className="font-medium">{en ? "Escrow (the contract)" : "Escrow (el contrato)"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {en ? "Holds the tenant's savings on Cardano." : "Guarda el ahorro del inquilino en Cardano."}
      </p>
      {view ? (
        <>
          <dl className="mt-6 space-y-4 text-sm">
            <div>
              <dt className="text-muted-foreground">{en ? "tUSDM locked" : "tUSDM bloqueados"}</dt>
              <dd
                key={pulse}
                className="text-2xl font-semibold duration-500 animate-in zoom-in-95"
              >
                {formatTusdm(view.escrowHeld, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {en ? "Equity tokens issued" : "Tokens de participación emitidos"}
              </dt>
              <dd>
                <a
                  className="underline"
                  href={scanUrl("token", view.equityUnit)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {formatTusdm(view.equity, locale)}
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {en ? "Contract address" : "Dirección del contrato"}
              </dt>
              <dd className="font-mono">
                <a
                  className="underline"
                  href={scanUrl("address", view.escrowAddress)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {shortAddress(view.escrowAddress)}
                </a>
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">
            {en
              ? "The tenant can withdraw these savings by exiting the lease, even while the protocol is paused. On reaching the target, they settle to the investor fund."
              : "El inquilino puede retirar este ahorro saliendo del contrato, incluso con el protocolo en pausa. Si llega a la meta, se liquida al inversor."}
          </p>
        </>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">
          {en ? "Reading blockchain…" : "Leyendo la blockchain…"}
        </p>
      )}
    </article>
  );
}
