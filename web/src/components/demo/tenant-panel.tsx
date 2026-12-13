"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatTusdm, friendlyError, scanUrl } from "@/lib/format";
import { useConnectedAddress } from "@/lib/wallet-session";
import { installmentsLeft, installmentsLeftText } from "@/lib/demo-model";
import { SplitBar } from "@/components/demo/split-bar";
import {
  connectTenant,
  exitLease,
  payInstallment,
  walletBalances,
  type LeaseView,
} from "@/lib/lease-client";
import { checkPayment } from "@/lib/invest";
import type { LeaseState } from "@/components/demo/demo-app";
import { toast } from "@/components/liquid-glass/glass-toast";

type Tenant = Awaited<ReturnType<typeof connectTenant>>;
const POLL_MS = 10_000;
const POLL_TRIES = 18; // ~3 minutes

export function TenantPanel({
  view,
  refresh,
  onTx,
  onPaid,
  onExited,
  pulse,
}: {
  view: LeaseState;
  refresh: () => Promise<LeaseView | null | undefined>;
  onTx: (hash: string) => void;
  /** Called once the chain shows a payment from this panel. */
  onPaid: () => void;
  /** Called once the chain shows the lease gone after this panel's exit. */
  onExited: () => void;
  pulse: number;
}) {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  // The wallet's balances, re-read after each operation, so Pay is checked before Lace signs.
  const [balances, setBalances] = useState<{ tusdm: bigint; ada: bigint } | null>(null);
  useEffect(() => {
    if (!tenant) return;
    walletBalances(tenant).then(setBalances, () => setBalances(null));
  }, [tenant, view?.paid]);
  const payCheck = balances && view ? checkPayment({ ...balances, installment: view.installment }) : null;

  async function run(label: string, action: (t: Tenant) => Promise<string>) {
    if (!tenant) return;
    setBusy(label);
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
        if (label === "exit" && next === null) {
          onExited();
          break;
        }
        if (label === "pay" && next != null && next.paid !== before) {
          onPaid();
          toast.success("Cuota pagada", {
            description: `${formatTusdm(next.rent)} de alquiler al fondo y ${formatTusdm(next.share)} a tu ahorro.`,
            action: { label: "Ver en Cardanoscan", onAction: () => window.open(scanUrl("transaction", hash), "_blank") },
          });
          break;
        }
      }
    } catch (err) {
      toast.error("No se pudo completar la operación", { description: friendlyError(err), duration: 8000 });
    } finally {
      setBusy(null);
    }
  }

  // A wallet connected elsewhere (the sidebar) connects here too; Lace already granted it.
  const connectedAddress = useConnectedAddress();
  useEffect(() => {
    if (connectedAddress && !tenant) void connect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect only when the address arrives
  }, [connectedAddress]);

  async function connect() {
    try {
      setTenant(await connectTenant());
    } catch (err) {
      toast.error("No se pudo conectar con Lace", { description: friendlyError(err), duration: 8000 });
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
            <p className="mt-2 text-xs text-muted-foreground">
              {installmentsLeftText(installmentsLeft(view))}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Tus{" "}
              <a className="underline" href={scanUrl("token", view.equityUnit)} target="_blank" rel="noreferrer">
                tokens de participación
              </a>{" "}
              están en tu Lace (Lace los muestra sin decimales).
            </p>
          </div>
        </dl>
      )}

      {view && <SplitBar rent={view.rent} share={view.share} pulse={pulse} />}

      <div className="mt-6 flex flex-wrap gap-3">
        {!tenant ? (
          <Button onClick={connect}>Conectar Lace</Button>
        ) : (
          <>
            <Button
              disabled={busy !== null || payCheck?.ok === false}
              onClick={() => run("pay", (t) => payInstallment(t.lease, t.wallet))}
            >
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

      {payCheck?.message && <p className="mt-3 text-sm text-red-700">{payCheck.message}</p>}
      {payCheck?.warning && <p className="mt-3 text-sm text-amber-700">{payCheck.warning}</p>}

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
            href={scanUrl("transaction", txHash)}
            target="_blank"
            rel="noreferrer"
          >
            Ver en Cardanoscan
          </a>
          {busy && " Esperando confirmación…"}
        </p>
      )}
    </article>
  );
}
