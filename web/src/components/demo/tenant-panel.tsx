"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatTusdm, friendlyError } from "@/lib/format";
import {
  connectTenant,
  exitLease,
  payInstallment,
  type LeaseView,
} from "@/lib/lease-client";
import type { LeaseState } from "@/app/demo/page";

type Tenant = Awaited<ReturnType<typeof connectTenant>>;
const POLL_MS = 10_000;
const POLL_TRIES = 18; // ~3 minutes

export function TenantPanel({
  view,
  refresh,
  onTx,
}: {
  view: LeaseState;
  refresh: () => Promise<LeaseView | null | undefined>;
  onTx: (hash: string) => void;
}) {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(label: string, action: (t: Tenant) => Promise<string>) {
    if (!tenant) return;
    setBusy(label);
    setError(null);
    setTxHash(null);
    try {
      const before = view?.paid;
      const hash = await action(tenant);
      setTxHash(hash);
      onTx(hash);
      // Wait for the chain to show the new state: the lease gone after an exit,
      // a higher `paid` after a payment. A failed read (undefined) keeps waiting.
      for (let i = 0; i < POLL_TRIES; i++) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const next = await refresh();
        if (label === "exit" ? next === null : next != null && next.paid !== before) break;
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(null);
    }
  }

  async function connect() {
    setError(null);
    try {
      setTenant(await connectTenant());
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  const progress =
    view && view.target > 0n ? Number((view.equity * 100n) / view.target) : 0;

  return (
    <article className="rounded-2xl border p-6">
      <h2 className="font-medium">Inquilino</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Paga la cuota desde Lace y suma participación.
      </p>

      {view && (
        <dl className="mt-6 space-y-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Cuota</dt>
            <dd>{formatTusdm(view.installment)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Cuotas pagadas</dt>
            <dd>{view.paid.toString()}</dd>
          </div>
          <div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Participación</dt>
              <dd>
                {formatTusdm(view.equity)} / {formatTusdm(view.target)}
              </dd>
            </div>
            <div
              className="mt-2 h-2 rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progreso hacia la meta"
            >
              <div className="h-2 rounded-full bg-[#2f6aa8]" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </dl>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {!tenant ? (
          <Button onClick={connect}>Conectar Lace</Button>
        ) : (
          <>
            <Button disabled={busy !== null} onClick={() => run("pay", (t) => payInstallment(t.lease, t.wallet))}>
              {busy === "pay" ? "Pagando…" : "Pagar cuota"}
            </Button>
            <Button
              variant="outline"
              disabled={busy !== null}
              onClick={() => run("exit", (t) => exitLease(t.lease, t.wallet, t.address))}
            >
              {busy === "exit" ? "Saliendo…" : "Salir del contrato"}
            </Button>
          </>
        )}
      </div>

      {tenant && (
        <p className="mt-4 font-mono text-xs text-muted-foreground">
          {tenant.address.slice(0, 14)}…{tenant.address.slice(-8)}
        </p>
      )}
      {txHash && (
        <p className="mt-4 text-sm">
          Transacción enviada.{" "}
          <a
            className="underline"
            href={`https://preprod.cardanoscan.io/transaction/${txHash}`}
            target="_blank"
            rel="noreferrer"
          >
            Ver en Cardanoscan
          </a>
          {busy && " Esperando confirmación…"}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      )}
    </article>
  );
}
