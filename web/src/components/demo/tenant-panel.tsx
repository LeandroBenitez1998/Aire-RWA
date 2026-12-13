"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTusdm, friendlyError, scanUrl } from "@/lib/format";
import { getLocale, useLocale } from "@/lib/locale";
import { useConnectedAddress } from "@/lib/wallet-session";
import { installmentsLeft, installmentsLeftText } from "@/lib/demo-model";
import { SplitBar } from "@/components/demo/split-bar";
import {
  connectTenant,
  exitLease,
  payInstallment,
  readLease,
  walletBalances,
  type LeaseView,
} from "@/lib/lease-client";
import { checkPayment } from "@/lib/invest";
import type { LeaseState } from "@/components/demo/demo-app";
import { GlassActionButton } from "@/components/liquid-glass/glass-action-button";
import { warmSweep } from "@/components/liquid-glass/glass-sweep";
import { toast } from "@/components/liquid-glass/glass-toast";

type Tenant = Awaited<ReturnType<typeof connectTenant>>;
const POLL_MS = 10_000;
const POLL_TRIES = 18; // ~3 minutes
// The wave's four colours, from the back of it to its front: deep, vivid, light, pale.
const SWEEP_GREEN = ["#009646", "#35ba00", "#8ceb5a", "#c4ff78"] as const;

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
  onPaid: (next: LeaseView) => void;
  /** Called once the chain shows the lease gone after this panel's exit. */
  onExited: () => void;
  pulse: number;
}) {
  const locale = useLocale();
  const en = locale === "en";
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const pendingPayRef = useRef<{ next: LeaseView; hash: string } | null>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const connectedAddress = useConnectedAddress();
  const activeTenant = connectedAddress && tenant?.address === connectedAddress ? tenant : null;
  // The wallet's balances, re-read after each operation, so Pay is checked before Lace signs.
  const [balances, setBalances] = useState<{ tusdm: bigint; ada: bigint } | null>(null);
  const activeBalances = activeTenant ? balances : null;
  useEffect(() => {
    if (!activeTenant) return;
    walletBalances(activeTenant).then(setBalances, () => setBalances(null));
  }, [activeTenant, view?.paid]);
  useEffect(() => {
    if (!activeTenant) return;
    const button = actionsRef.current?.querySelector<HTMLButtonElement>("[data-glass-host]");
    return warmSweep(button ?? undefined, "center");
  }, [activeTenant]);
  const payCheck = activeBalances && view ? checkPayment({ ...activeBalances, installment: view.installment }, locale) : null;

  async function pay() {
    if (!activeTenant || !view) {
      throw new Error(
        en
          ? "Cannot pay yet: connect Lace or wait for the lease to load."
          : "Todavía no se puede pagar: falta conectar Lace o leer el contrato.",
      );
    }
    if (payCheck?.ok === false) {
      throw new Error(
        payCheck.message ??
          (en ? "Cannot pay this installment under current conditions." : "No se puede pagar la cuota en estas condiciones."),
      );
    }
    setBusy("pay");
    setTxHash(null);
    pendingPayRef.current = null;
    try {
      const before = view.paid;
      const hash = await payInstallment(activeTenant.lease, activeTenant.wallet);
      setTxHash(hash);
      onTx(hash);
      // Wait for the chain to show a higher `paid` count without updating `view` yet:
      // `commitPay` commits the new state inside the sweep's view transition.
      for (let i = 0; i < POLL_TRIES; i++) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const next = await readLease().catch(() => undefined);
        if (next != null && next.paid !== before) {
          pendingPayRef.current = { next, hash };
          return;
        }
      }
      throw new Error(
        getLocale() === "en"
          ? "Transaction submitted, but not confirmed on Cardano yet. Check it on Cardanoscan."
          : "La transacción se envió, pero todavía no se confirmó en Cardano. Revisala en Cardanoscan.",
      );
    } catch (err) {
      setBusy(null);
      throw err;
    }
  }

  function commitPay() {
    setBusy(null);
    const confirmed = pendingPayRef.current;
    pendingPayRef.current = null;
    if (!confirmed) return;
    onPaid(confirmed.next);
    queueMicrotask(() => {
      const l = getLocale();
      toast.success(l === "en" ? "Installment paid" : "Cuota pagada", {
        description:
          l === "en"
            ? `${formatTusdm(confirmed.next.rent, l)} rent to the fund and ${formatTusdm(confirmed.next.share, l)} to your savings.`
            : `${formatTusdm(confirmed.next.rent, l)} de alquiler al fondo y ${formatTusdm(confirmed.next.share, l)} a tu ahorro.`,
        action: {
          label: l === "en" ? "View on Cardanoscan" : "Ver en Cardanoscan",
          onAction: () => window.open(scanUrl("transaction", confirmed.hash), "_blank"),
        },
      });
    });
  }

  async function exit() {
    if (!activeTenant) return;
    // ponytail: native confirm; Exit burns the lease and cannot be undone.
    if (
      !window.confirm(
        en
          ? "Are you sure you want to exit? This permanently closes your lease and returns your savings."
          : "¿Seguro que querés salir? Esto cierra tu contrato para siempre y te devuelve tu ahorro.",
      )
    )
      return;
    setBusy("exit");
    setTxHash(null);
    try {
      const hash = await exitLease(activeTenant.lease, activeTenant.wallet, activeTenant.address);
      setTxHash(hash);
      onTx(hash);
      // Wait for the chain to show the lease gone after an exit.
      // A failed read (undefined) keeps waiting.
      for (let i = 0; i < POLL_TRIES; i++) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const next = await refresh();
        if (next === null) {
          onExited();
          break;
        }
      }
    } catch (err) {
      const l = getLocale();
      toast.error(l === "en" ? "Could not complete operation" : "No se pudo completar la operación", {
        description: friendlyError(err, l),
        duration: 8000,
      });
    } finally {
      setBusy(null);
    }
  }

  // A wallet connected elsewhere (the sidebar) connects here too; Lace already granted it.
  useEffect(() => {
    if (connectedAddress && !activeTenant) void connect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect only when the address arrives
  }, [connectedAddress]);

  async function connect() {
    try {
      setTenant(await connectTenant());
    } catch (err) {
      const l = getLocale();
      toast.error(l === "en" ? "Could not connect Lace" : "No se pudo conectar con Lace", {
        description: friendlyError(err, l),
        duration: 8000,
      });
    }
  }

  const progress =
    view && view.target > 0n ? Number((view.equity * 100n) / view.target) : 0;

  return (
    <article className="rounded-2xl border p-6">
      <h2 className="font-medium">{en ? "Tenant" : "Inquilino"}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {en
          ? "Pay your installment from Lace and build equity."
          : "Paga la cuota desde Lace y suma participación."}
      </p>

      {view && (
        <dl className="mt-6 space-y-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{en ? "Installment" : "Cuota"}</dt>
            <dd>{formatTusdm(view.installment, locale)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{en ? "Paid installments" : "Cuotas pagadas"}</dt>
            <dd>{view.paid.toString()}</dd>
          </div>
          <div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{en ? "Equity" : "Participación"}</dt>
              <dd>
                {formatTusdm(view.equity, locale)} / {formatTusdm(view.target, locale)}
              </dd>
            </div>
            <div
              className="mt-2 h-2 rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={en ? "Progress toward target" : "Progreso hacia la meta"}
            >
              <div className="h-2 rounded-full bg-[#2f6aa8]" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              {installmentsLeftText(installmentsLeft(view), locale)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {en ? "Your " : "Tus "}
              <a className="underline" href={scanUrl("token", view.equityUnit)} target="_blank" rel="noreferrer">
                {en ? "equity tokens" : "tokens de participación"}
              </a>{" "}
              {en
                ? "are in your Lace wallet (Lace displays them without decimals)."
                : "están en tu Lace (Lace los muestra sin decimales)."}
            </p>
          </div>
        </dl>
      )}

      {view && <SplitBar rent={view.rent} share={view.share} pulse={pulse} />}

      <div ref={actionsRef} className="mt-6 flex flex-wrap items-center gap-3">
        {!activeTenant ? (
          <Button onClick={connect}>{en ? "Connect Lace" : "Conectar Lace"}</Button>
        ) : (
          <>
            <GlassActionButton
              material="tinted"
              className="bg-neutral-900 text-white transition-colors duration-300 data-[state=success]:bg-[#30d158] data-[state=success]:text-neutral-950 dark:bg-white dark:text-neutral-900 dark:data-[state=success]:bg-[#30d158] dark:data-[state=success]:text-neutral-950"
              disabled={!view || busy === "exit" || payCheck?.ok === false}
              pendingLabel={en ? "Paying…" : "Pagando…"}
              successLabel={en ? "Installment paid" : "Cuota pagada"}
              errorLabel={en ? "Payment failed · Retry" : "No se pagó · Reintentar"}
              resetAfter={2400}
              icon={<ArrowUp strokeWidth={2} />}
              onAction={pay}
              onActionError={(err) => {
                const l = getLocale();
                toast.error(l === "en" ? "Could not pay installment" : "No se pudo pagar la cuota", {
                  description: friendlyError(err, l),
                  duration: 8000,
                });
              }}
              sweep={{
                from: "center",
                colors: SWEEP_GREEN,
                change: commitPay,
              }}
            >
              {en ? "Pay installment" : "Pagar cuota"}
            </GlassActionButton>
            <Button
              variant="outline"
              disabled={busy !== null}
              onClick={() => void exit()}
            >
              {busy === "exit"
                ? en
                  ? "Exiting…"
                  : "Saliendo…"
                : en
                  ? "Exit lease"
                  : "Salir del contrato"}
            </Button>
          </>
        )}
      </div>

      {payCheck?.message && <p className="mt-3 text-sm text-red-700">{payCheck.message}</p>}
      {payCheck?.warning && <p className="mt-3 text-sm text-amber-700">{payCheck.warning}</p>}

      {activeTenant && (
        <p className="mt-4 font-mono text-xs text-muted-foreground">
          {activeTenant.address.slice(0, 14)}…{activeTenant.address.slice(-8)}
        </p>
      )}
      {txHash && (
        <p className="mt-4 text-sm">
          {en ? "Transaction sent. " : "Transacción enviada. "}
          <a
            className="underline"
            href={scanUrl("transaction", txHash)}
            target="_blank"
            rel="noreferrer"
          >
            {en ? "View on Cardanoscan" : "Ver en Cardanoscan"}
          </a>
          {busy && (en ? " Awaiting confirmation…" : " Esperando confirmación…")}
        </p>
      )}
    </article>
  );
}
