"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { checkInvestment, holdingValue, mintPreview, tenantOf } from "@/lib/invest";
import { formatTusdm, friendlyError, parseTusdm, scanUrl, shortAddress } from "@/lib/format";
import { sharePrice } from "@/lib/demo-model";
import {
  connectInvestor,
  depositToFund,
  walletBalances,
  readFund,
  sharesHeld,
  withdrawFromFund,
  type FundView,
  type Investor,
  type LeaseView,
} from "@/lib/lease-client";
import type { Pilot } from "@/lib/pilots";
import { useConnectedAddress } from "@/lib/wallet-session";
import { GlassActionButton } from "@/components/liquid-glass/glass-action-button";
import { toast } from "@/components/liquid-glass/glass-toast";

const POLL_MS = 10_000;
const POLL_TRIES = 18; // ~3 minutes
const FAUCET = "https://tusdm.moneta.global";

type Balances = { tusdm: bigint; ada: bigint; shares: bigint };
type Busy = "connect" | "deposit" | "withdraw" | null;

const usd = (n: number) => `USD ${n.toLocaleString("es-AR")}`;
const shareCount = (n: bigint) => formatTusdm(n).replace(" tUSDM", "");

/** Exact tUSDM text a parseTusdm round-trips: 6 decimals, trailing zeros trimmed. */
function plainAmount(base: bigint): string {
  const frac = (base % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return frac === "" ? (base / 1_000_000n).toString() : `${base / 1_000_000n}.${frac}`;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-white/60">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

const button =
  "rounded-full px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40";
const primary = `${button} bg-white text-[#0b2547] hover:bg-white/90`;
const secondary = `${button} border border-white/30 hover:bg-white/10`;

/**
 * Invest flow shown over an open pilot in the gallery. The money goes into the Aire fund, which
 * collects this lease's rent; the panel shows both so the investor sees what they are buying.
 */
export function PilotInvest({
  pilot,
  lease,
  tenants,
  onClose,
  onTx,
}: {
  pilot: Pilot;
  lease: LeaseView;
  /** Residents of the open leases; their wallets cannot invest. */
  tenants: { name: string; resident: string }[];
  onClose: () => void;
  onTx?: (hash: string) => void;
}) {
  const [fund, setFund] = useState<FundView | null | undefined>(undefined);
  const [investor, setInvestor] = useState<Investor | null>(null);
  const [balances, setBalances] = useState<Balances | null>(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState<Busy>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const connectedAddress = useConnectedAddress();
  const activeInvestor = connectedAddress && investor?.address === connectedAddress ? investor : null;
  const activeBalances = activeInvestor ? balances : null;

  const loadBalances = useCallback(async (who: Investor, current: FundView | null | undefined) => {
    const { tusdm, ada } = await walletBalances(who);
    const shares = current ? await sharesHeld(who, current.shareUnit) : 0n;
    setBalances({ tusdm, ada, shares });
  }, []);

  const connect = useCallback(
    async (current: FundView | null | undefined) => {
      setBusy("connect");
      try {
        const who = await connectInvestor();
        setInvestor(who);
        await loadBalances(who, current);
      } catch (err) {
        toast.error("No se pudo conectar con Lace", { description: friendlyError(err), duration: 8000 });
      } finally {
        setBusy(null);
      }
    },
    [loadBalances],
  );

  // Opening the panel reads the fund; Lace only connects when a session is active or requested.
  useEffect(() => {
    readFund().then(
      (next) => {
        setFund(next);
      },
      (err) => {
        setFund(null);
        // `id` updates the same toast in place instead of stacking a duplicate on re-render.
        toast.error("No se pudo leer el Fondo Aire", {
          id: "pilot-fund-read",
          description: friendlyError(err),
          duration: 8000,
        });
      },
    );
  }, []);

  useEffect(() => {
    if (!connectedAddress || !fund || activeInvestor || busy !== null) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void connect(fund);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect only when a session exists
  }, [connectedAddress, fund]);

  // Runs a fund transaction, then waits until the chain shows the new share supply.
  // Errors propagate: the action button and the withdraw caller surface them (toast).
  async function run(kind: "deposit" | "withdraw", action: (who: Investor) => Promise<string>) {
    if (!activeInvestor || !fund) throw new Error("Todavía no se puede operar: falta conectar la wallet o leer el fondo.");
    setBusy(kind);
    setTxHash(null);
    try {
      const hash = await action(activeInvestor);
      setTxHash(hash);
      onTx?.(hash);
      for (let i = 0; i < POLL_TRIES; i++) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const next = await readFund().catch(() => undefined);
        if (next && next.shares !== fund.shares) {
          setFund(next);
          await loadBalances(activeInvestor, next);
          const delta = next.shares > fund.shares ? next.shares - fund.shares : fund.shares - next.shares;
          toast.success(kind === "deposit" ? "Inversión confirmada" : "Retiro confirmado", {
            description:
              kind === "deposit"
                ? `Recibiste ${shareCount(delta)} cuotapartes del Fondo Aire.`
                : `Devolviste ${shareCount(delta)} cuotapartes al Fondo Aire.`,
            action: { label: "Ver en Cardanoscan", onAction: () => window.open(scanUrl("transaction", hash), "_blank") },
          });
          break;
        }
      }
      setAmount("");
    } finally {
      setBusy(null);
    }
  }

  const sending = busy === "deposit" || busy === "withdraw";
  const parsed = parseTusdm(amount);
  const minted = fund ? mintPreview(parsed, fund.value, fund.shares) : 0n;
  const check = checkInvestment({
    amount: parsed,
    balance: activeBalances?.tusdm ?? 0n,
    ada: activeBalances?.ada ?? 0n,
    shares: minted,
    tenantOf: activeInvestor ? tenantOf(activeInvestor.address, tenants) : null,
  });
  const exitValue = activeBalances && fund ? holdingValue(activeBalances.shares, fund.value, fund.shares) : 0n;
  const progress = lease.target > 0n ? Number((lease.equity * 100n) / lease.target) : 0;

  return (
    <div
      role="dialog"
      aria-label={`Invertir en ${pilot.name}`}
      className="absolute inset-0 z-[3] overflow-auto bg-[#0b2547]/80 p-4 text-white backdrop-blur-md sm:p-8"
      // Escape leaves the invest flow only; the deck behind stays open. Blocked while a tx is in flight.
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        if (!sending) onClose();
      }}
    >
      <div className="mx-auto max-w-4xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs tracking-wide text-white/60 uppercase">Invertir</p>
            <h3 className="text-2xl font-semibold">
              {pilot.name} · {pilot.zone}
            </h3>
          </div>
          <button type="button" className={secondary} disabled={sending} onClick={onClose}>
            Salir
          </button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-[1fr_17rem]">
          <div className="space-y-6">
            <section aria-label="En qué invertís" className="rounded-2xl border border-white/15 bg-white/5 p-5 text-sm">
              <h4 className="font-medium">En qué invertís</h4>
              <p className="mt-1 text-white/70">
                Tu dinero entra al Fondo Aire, que financia esta propiedad y cobra su alquiler: cada cuota del
                inquilino sube el valor de tu cuotaparte.
              </p>
              <dl className="mt-4 space-y-2">
                <Row label="Propiedad">{pilot.description}</Row>
                <Row label="Precio de referencia">{usd(pilot.priceUsd)}</Row>
                <Row label="Cuota del inquilino">{formatTusdm(lease.installment)}</Row>
                <Row label="Cuotas pagadas">{lease.paid.toString()}</Row>
                <Row label="Alquiler cobrado por el fondo">{formatTusdm(lease.rentTotal)}</Row>
                <Row label="Ahorro del inquilino">
                  {formatTusdm(lease.equity)} de {formatTusdm(lease.target)}
                </Row>
              </dl>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15"
                role="progressbar"
                aria-label="Avance del ahorro del inquilino"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full bg-white" style={{ width: `${progress}%` }} />
              </div>
              <dl className="mt-4 space-y-2 border-t border-white/15 pt-4">
                {fund ? (
                  <>
                    <Row label="Total en el fondo">{formatTusdm(fund.value)}</Row>
                    <Row label="Valor de la cuotaparte">
                      {sharePrice(fund.value, fund.shares).toLocaleString("es-AR", { maximumFractionDigits: 4 })} tUSDM
                    </Row>
                    <Row label="Contrato del fondo">
                      <a className="font-mono underline" href={scanUrl("address", fund.address)} target="_blank" rel="noreferrer">
                        {shortAddress(fund.address)}
                      </a>
                    </Row>
                  </>
                ) : (
                  <p className="text-white/60">
                    {fund === undefined ? "Leyendo el fondo en preprod…" : "El fondo no está configurado."}
                  </p>
                )}
              </dl>
            </section>

            <section aria-label="Monto" className="rounded-2xl border border-white/15 bg-white/5 p-5 text-sm">
              {!activeInvestor ? (
                <div className="space-y-3">
                  <p className="text-white/70">
                    {busy === "connect"
                      ? "Confirmá la conexión en Lace…"
                      : "Conectá Lace (preprod) para ver tu saldo y poder invertir."}
                  </p>
                  {busy !== "connect" && fund && (
                    <button type="button" className={primary} onClick={() => void connect(fund)}>
                      Conectar Lace
                    </button>
                  )}
                </div>
              ) : (
                <form className="space-y-3" onSubmit={(e) => e.preventDefault()}>
                  {/* The submit button below runs the action; this only stops the reload (Enter in the amount re-clicks it). */}
                  <label className="block font-medium" htmlFor={`monto-${pilot.id}`}>
                    ¿Cuánto querés invertir?
                  </label>
                  <div className="flex gap-2">
                    <input
                      id={`monto-${pilot.id}`}
                      className="h-10 w-full rounded-full border border-white/30 bg-transparent px-4 placeholder:text-white/40"
                      inputMode="decimal"
                      placeholder="tUSDM, ej. 10"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      disabled={busy !== null}
                    />
                    <button
                      type="button"
                      className={secondary}
                      disabled={busy !== null || !activeBalances || activeBalances.tusdm <= 0n}
                      onClick={() => activeBalances && setAmount(plainAmount(activeBalances.tusdm))}
                    >
                      Máx
                    </button>
                  </div>
                  {amount !== "" && parsed === null && (
                    <p className="text-red-300">Ingresá un monto válido, con hasta 6 decimales.</p>
                  )}
                  {check.message && <p className="text-red-300">{check.message}</p>}
                  {check.warning && <p className="text-amber-300">{check.warning}</p>}
                  {parsed && check.ok && (
                    <p className="text-white/70">Recibirías {shareCount(minted)} cuotapartes del Fondo Aire.</p>
                  )}
                  <GlassActionButton
                    type="submit"
                    material="tinted"
                    className="bg-white text-[#0b2547]"
                    disabled={busy !== null || !check.ok}
                    pendingLabel="Invirtiendo…"
                    successLabel="Invertido"
                    errorLabel="No se invirtió · Reintentar"
                    resetAfter={2400}
                    // A confirmed investment is the moment of the demo: a wave crosses the page.
                    sweep={{ from: "center" }}
                    onAction={() => {
                      if (!parsed || !check.ok) throw new Error("Revisá el monto: no se puede invertir en estas condiciones.");
                      return run("deposit", (who) => depositToFund(who, parsed));
                    }}
                    onActionError={(err) =>
                      toast.error("No se pudo invertir", { description: friendlyError(err), duration: 8000 })
                    }
                  >
                    Invertir
                  </GlassActionButton>
                </form>
              )}

              {txHash && (
                <p className="mt-4">
                  Transacción enviada:{" "}
                  <a className="underline" href={scanUrl("transaction", txHash)} target="_blank" rel="noreferrer">
                    ver en Cardanoscan
                  </a>
                  {sending ? " · esperando confirmación…" : " · también figura en Actividad."}
                </p>
              )}
              {activeInvestor && activeBalances && activeBalances.shares > 0n && (
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
                  <span className="text-xs text-white/60">Salís del fondo cuando quieras:</span>
                  <button
                    type="button"
                    className={secondary}
                    disabled={busy !== null}
                    onClick={() =>
                      void run("withdraw", (who) => withdrawFromFund(who, activeBalances.shares)).catch((err: unknown) =>
                        toast.error("No se pudo retirar del fondo", { description: friendlyError(err), duration: 8000 }),
                      )
                    }
                  >
                    {busy === "withdraw" ? "Retirando…" : `Retirar todo (${formatTusdm(exitValue)})`}
                  </button>
                </div>
              )}
            </section>
          </div>

          <aside aria-label="Tu billetera" className="h-fit rounded-2xl border border-white/15 bg-white/5 p-5 text-sm">
            <p className="font-medium">Tu billetera</p>
            {!activeInvestor || !activeBalances ? (
              <p className="mt-2 text-white/60">Sin conectar.</p>
            ) : (
              <dl className="mt-3 space-y-3">
                <div>
                  <dt className="text-xs text-white/60">Lace</dt>
                  <dd className="font-mono text-xs">{shortAddress(activeInvestor.address)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/60">tUSDM disponible</dt>
                  <dd className="text-lg font-semibold">{formatTusdm(activeBalances.tusdm)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/60">tADA (comisiones)</dt>
                  <dd>{(Number(activeBalances.ada) / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 2 })}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/60">Tus cuotapartes</dt>
                  <dd>
                    {shareCount(activeBalances.shares)}
                    {activeBalances.shares > 0n && ` · valen ${formatTusdm(exitValue)}`}
                  </dd>
                </div>
                <p
                  className={`rounded-xl px-3 py-2 text-xs ${
                    parsed === null ? "bg-white/10 text-white/70" : check.ok ? "bg-emerald-400/20 text-emerald-100" : "bg-red-400/20 text-red-100"
                  }`}
                >
                  {parsed === null
                    ? activeBalances.tusdm > 0n
                      ? "Elegí un monto para ver si te alcanza."
                      : "No tenés tUSDM en esta wallet."
                    : check.ok
                      ? `Te alcanza: te quedarían ${formatTusdm(activeBalances.tusdm - parsed)}.`
                      : "No te alcanza para ese monto."}
                </p>
                {activeBalances.tusdm <= 0n && (
                  <a className="block text-xs underline" href={FAUCET} target="_blank" rel="noreferrer">
                    Conseguir tUSDM de prueba
                  </a>
                )}
              </dl>
            )}
          </aside>
        </div>

        <p className="mt-6 text-xs text-white/60">
          Testnet (preprod), con tokens de prueba: no es una oferta de inversión ni promete rendimientos. El rendimiento
          sale solo del alquiler que pagan los inquilinos.
        </p>
      </div>
    </div>
  );
}
