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
import { getLocale, useLocale, type Locale } from "@/lib/locale";
import { pilotCopy, type Pilot } from "@/lib/pilots";
import { useConnectedAddress } from "@/lib/wallet-session";
import { GlassActionButton } from "@/components/liquid-glass/glass-action-button";
import { toast } from "@/components/liquid-glass/glass-toast";

const POLL_MS = 10_000;
const POLL_TRIES = 18; // ~3 minutes
const FAUCET = "https://tusdm.moneta.global";

type Balances = { tusdm: bigint; ada: bigint; shares: bigint };
type Busy = "connect" | "deposit" | "withdraw" | null;

const usd = (n: number, locale: Locale) =>
  `USD ${n.toLocaleString(locale === "en" ? "en-US" : "es-AR")}`;
const shareCount = (n: bigint, locale: Locale) =>
  formatTusdm(n, locale).replace(" tUSDM", "");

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
  const locale = useLocale();
  const en = locale === "en";
  const pCopy = pilotCopy(pilot, locale);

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
        const l = getLocale();
        toast.error(l === "en" ? "Could not connect Lace" : "No se pudo conectar con Lace", {
          description: friendlyError(err, l),
          duration: 8000,
        });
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
        const l = getLocale();
        // `id` updates the same toast in place instead of stacking a duplicate on re-render.
        toast.error(l === "en" ? "Could not read Aire Fund" : "No se pudo leer el Fondo Aire", {
          id: "pilot-fund-read",
          description: friendlyError(err, l),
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
    if (!activeInvestor || !fund) {
      throw new Error(
        en
          ? "Cannot submit yet: connect your wallet or wait for the fund to load."
          : "Todavía no se puede operar: falta conectar la wallet o leer el fondo.",
      );
    }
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
          const l = getLocale();
          toast.success(
            kind === "deposit"
              ? l === "en"
                ? "Investment confirmed"
                : "Inversión confirmada"
              : l === "en"
                ? "Withdrawal confirmed"
                : "Retiro confirmado",
            {
              description:
                kind === "deposit"
                  ? l === "en"
                    ? `You received ${shareCount(delta, l)} Aire Fund shares.`
                    : `Recibiste ${shareCount(delta, l)} cuotapartes del Fondo Aire.`
                  : l === "en"
                    ? `You returned ${shareCount(delta, l)} Aire Fund shares.`
                    : `Devolviste ${shareCount(delta, l)} cuotapartes al Fondo Aire.`,
              action: {
                label: l === "en" ? "View on Cardanoscan" : "Ver en Cardanoscan",
                onAction: () => window.open(scanUrl("transaction", hash), "_blank"),
              },
            },
          );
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
  const check = checkInvestment(
    {
      amount: parsed,
      balance: activeBalances?.tusdm ?? 0n,
      ada: activeBalances?.ada ?? 0n,
      shares: minted,
      tenantOf: activeInvestor ? tenantOf(activeInvestor.address, tenants) : null,
    },
    locale,
  );
  const exitValue = activeBalances && fund ? holdingValue(activeBalances.shares, fund.value, fund.shares) : 0n;
  const progress = lease.target > 0n ? Number((lease.equity * 100n) / lease.target) : 0;

  return (
    <div
      role="dialog"
      aria-label={en ? `Invest in ${pCopy.name}` : `Invertir en ${pCopy.name}`}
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
            <p className="text-xs tracking-wide text-white/60 uppercase">
              {en ? "Invest" : "Invertir"}
            </p>
            <h3 className="text-2xl font-semibold">
              {pCopy.name} · {pCopy.zone}
            </h3>
          </div>
          <button type="button" className={secondary} disabled={sending} onClick={onClose}>
            {en ? "Close" : "Salir"}
          </button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-[1fr_17rem]">
          <div className="space-y-6">
            <section
              aria-label={en ? "What you invest in" : "En qué invertís"}
              className="rounded-2xl border border-white/15 bg-white/5 p-5 text-sm"
            >
              <h4 className="font-medium">{en ? "What you invest in" : "En qué invertís"}</h4>
              <p className="mt-1 text-white/70">
                {en
                  ? "Your deposit enters the Aire Fund, which finances this property and collects its rent: every tenant installment raises the value of your share."
                  : "Tu dinero entra al Fondo Aire, que financia esta propiedad y cobra su alquiler: cada cuota del inquilino sube el valor de tu cuotaparte."}
              </p>
              <dl className="mt-4 space-y-2">
                <Row label={en ? "Property" : "Propiedad"}>{pCopy.description}</Row>
                <Row label={en ? "Reference price" : "Precio de referencia"}>
                  {usd(pilot.priceUsd, locale)}
                </Row>
                <Row label={en ? "Tenant installment" : "Cuota del inquilino"}>
                  {formatTusdm(lease.installment, locale)}
                </Row>
                <Row label={en ? "Paid installments" : "Cuotas pagadas"}>
                  {lease.paid.toString()}
                </Row>
                <Row label={en ? "Rent collected by fund" : "Alquiler cobrado por el fondo"}>
                  {formatTusdm(lease.rentTotal, locale)}
                </Row>
                <Row label={en ? "Tenant savings" : "Ahorro del inquilino"}>
                  {en
                    ? `${formatTusdm(lease.equity, locale)} of ${formatTusdm(lease.target, locale)}`
                    : `${formatTusdm(lease.equity, locale)} de ${formatTusdm(lease.target, locale)}`}
                </Row>
              </dl>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15"
                role="progressbar"
                aria-label={en ? "Tenant savings progress" : "Avance del ahorro del inquilino"}
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div className="h-full bg-white" style={{ width: `${progress}%` }} />
              </div>
              <dl className="mt-4 space-y-2 border-t border-white/15 pt-4">
                {fund ? (
                  <>
                    <Row label={en ? "Total in fund" : "Total en el fondo"}>
                      {formatTusdm(fund.value, locale)}
                    </Row>
                    <Row label={en ? "Share price" : "Valor de la cuotaparte"}>
                      {sharePrice(fund.value, fund.shares).toLocaleString(
                        en ? "en-US" : "es-AR",
                        { maximumFractionDigits: 4 },
                      )}{" "}
                      tUSDM
                    </Row>
                    <Row label={en ? "Fund contract" : "Contrato del fondo"}>
                      <a className="font-mono underline" href={scanUrl("address", fund.address)} target="_blank" rel="noreferrer">
                        {shortAddress(fund.address)}
                      </a>
                    </Row>
                  </>
                ) : (
                  <p className="text-white/60">
                    {fund === undefined
                      ? en
                        ? "Reading fund on preprod…"
                        : "Leyendo el fondo en preprod…"
                      : en
                        ? "The fund is not configured."
                        : "El fondo no está configurado."}
                  </p>
                )}
              </dl>
            </section>

            <section
              aria-label={en ? "Amount" : "Monto"}
              className="rounded-2xl border border-white/15 bg-white/5 p-5 text-sm"
            >
              {!activeInvestor ? (
                <div className="space-y-3">
                  <p className="text-white/70">
                    {busy === "connect"
                      ? en
                        ? "Confirm connection in Lace…"
                        : "Confirmá la conexión en Lace…"
                      : en
                        ? "Connect Lace (preprod) to check your balance and invest."
                        : "Conectá Lace (preprod) para ver tu saldo y poder invertir."}
                  </p>
                  {busy !== "connect" && fund && (
                    <button type="button" className={primary} onClick={() => void connect(fund)}>
                      {en ? "Connect Lace" : "Conectar Lace"}
                    </button>
                  )}
                </div>
              ) : (
                <form className="space-y-3" onSubmit={(e) => e.preventDefault()}>
                  {/* The submit button below runs the action; this only stops the reload (Enter in the amount re-clicks it). */}
                  <label className="block font-medium" htmlFor={`monto-${pilot.id}`}>
                    {en ? "How much do you want to invest?" : "¿Cuánto querés invertir?"}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id={`monto-${pilot.id}`}
                      className="h-10 w-full rounded-full border border-white/30 bg-transparent px-4 placeholder:text-white/40"
                      inputMode="decimal"
                      placeholder={en ? "tUSDM, e.g. 10" : "tUSDM, ej. 10"}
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
                      {en ? "Max" : "Máx"}
                    </button>
                  </div>
                  {amount !== "" && parsed === null && (
                    <p className="text-red-300">
                      {en
                        ? "Enter a valid amount with up to 6 decimals."
                        : "Ingresá un monto válido, con hasta 6 decimales."}
                    </p>
                  )}
                  {check.message && <p className="text-red-300">{check.message}</p>}
                  {check.warning && <p className="text-amber-300">{check.warning}</p>}
                  {parsed && check.ok && (
                    <p className="text-white/70">
                      {en
                        ? `You would receive ${shareCount(minted, locale)} Aire Fund shares.`
                        : `Recibirías ${shareCount(minted, locale)} cuotapartes del Fondo Aire.`}
                    </p>
                  )}
                  <GlassActionButton
                    type="submit"
                    material="tinted"
                    className="bg-white text-[#0b2547]"
                    disabled={busy !== null || !check.ok}
                    pendingLabel={en ? "Investing…" : "Invirtiendo…"}
                    successLabel={en ? "Invested" : "Invertido"}
                    errorLabel={en ? "Failed · Retry" : "No se invirtió · Reintentar"}
                    resetAfter={2400}
                    // A confirmed investment is the moment of the demo: a wave crosses the page.
                    sweep={{ from: "center" }}
                    onAction={() => {
                      if (!parsed || !check.ok) {
                        throw new Error(
                          en
                            ? "Review the amount: cannot invest under these conditions."
                            : "Revisá el monto: no se puede invertir en estas condiciones.",
                        );
                      }
                      return run("deposit", (who) => depositToFund(who, parsed));
                    }}
                    onActionError={(err) => {
                      const l = getLocale();
                      toast.error(l === "en" ? "Could not invest" : "No se pudo invertir", {
                        description: friendlyError(err, l),
                        duration: 8000,
                      });
                    }}
                  >
                    {en ? "Invest" : "Invertir"}
                  </GlassActionButton>
                </form>
              )}

              {txHash && (
                <p className="mt-4">
                  {en ? "Transaction sent: " : "Transacción enviada: "}
                  <a className="underline" href={scanUrl("transaction", txHash)} target="_blank" rel="noreferrer">
                    {en ? "view on Cardanoscan" : "ver en Cardanoscan"}
                  </a>
                  {sending
                    ? en
                      ? " · awaiting confirmation…"
                      : " · esperando confirmación…"
                    : en
                      ? " · also listed in Activity."
                      : " · también figura en Actividad."}
                </p>
              )}
              {activeInvestor && activeBalances && activeBalances.shares > 0n && (
                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
                  <span className="text-xs text-white/60">
                    {en ? "Exit the fund anytime:" : "Salís del fondo cuando quieras:"}
                  </span>
                  <button
                    type="button"
                    className={secondary}
                    disabled={busy !== null}
                    onClick={() =>
                      void run("withdraw", (who) => withdrawFromFund(who, activeBalances.shares)).catch((err: unknown) => {
                        const l = getLocale();
                        toast.error(
                          l === "en" ? "Could not withdraw from fund" : "No se pudo retirar del fondo",
                          { description: friendlyError(err, l), duration: 8000 },
                        );
                      })
                    }
                  >
                    {busy === "withdraw"
                      ? en
                        ? "Withdrawing…"
                        : "Retirando…"
                      : en
                        ? `Withdraw all (${formatTusdm(exitValue, locale)})`
                        : `Retirar todo (${formatTusdm(exitValue, locale)})`}
                  </button>
                </div>
              )}
            </section>
          </div>

          <aside
            aria-label={en ? "Your wallet" : "Tu billetera"}
            className="h-fit rounded-2xl border border-white/15 bg-white/5 p-5 text-sm"
          >
            <p className="font-medium">{en ? "Your wallet" : "Tu billetera"}</p>
            {!activeInvestor || !activeBalances ? (
              <p className="mt-2 text-white/60">{en ? "Not connected." : "Sin conectar."}</p>
            ) : (
              <dl className="mt-3 space-y-3">
                <div>
                  <dt className="text-xs text-white/60">Lace</dt>
                  <dd className="font-mono text-xs">{shortAddress(activeInvestor.address)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/60">
                    {en ? "Available tUSDM" : "tUSDM disponible"}
                  </dt>
                  <dd className="text-lg font-semibold">{formatTusdm(activeBalances.tusdm, locale)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/60">
                    {en ? "tADA (fees)" : "tADA (comisiones)"}
                  </dt>
                  <dd>
                    {(Number(activeBalances.ada) / 1_000_000).toLocaleString(
                      en ? "en-US" : "es-AR",
                      { maximumFractionDigits: 2 },
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-white/60">
                    {en ? "Your shares" : "Tus cuotapartes"}
                  </dt>
                  <dd>
                    {shareCount(activeBalances.shares, locale)}
                    {activeBalances.shares > 0n &&
                      (en
                        ? ` · worth ${formatTusdm(exitValue, locale)}`
                        : ` · valen ${formatTusdm(exitValue, locale)}`)}
                  </dd>
                </div>
                <p
                  className={`rounded-xl px-3 py-2 text-xs ${
                    parsed === null ? "bg-white/10 text-white/70" : check.ok ? "bg-emerald-400/20 text-emerald-100" : "bg-red-400/20 text-red-100"
                  }`}
                >
                  {parsed === null
                    ? activeBalances.tusdm > 0n
                      ? en
                        ? "Enter an amount to check your balance."
                        : "Elegí un monto para ver si te alcanza."
                      : en
                        ? "You have no tUSDM in this wallet."
                        : "No tenés tUSDM en esta wallet."
                    : check.ok
                      ? en
                        ? `Enough balance: ${formatTusdm(activeBalances.tusdm - parsed, locale)} left.`
                        : `Te alcanza: te quedarían ${formatTusdm(activeBalances.tusdm - parsed, locale)}.`
                      : en
                        ? "Insufficient balance for that amount."
                        : "No te alcanza para ese monto."}
                </p>
                {activeBalances.tusdm <= 0n && (
                  <a className="block text-xs underline" href={FAUCET} target="_blank" rel="noreferrer">
                    {en ? "Get test tUSDM" : "Conseguir tUSDM de prueba"}
                  </a>
                )}
              </dl>
            )}
          </aside>
        </div>

        <p className="mt-6 text-xs text-white/60">
          {en
            ? "Testnet (preprod) with test tokens: this is not an investment offer and does not guarantee returns. Yield comes solely from rent paid by tenants."
            : "Testnet (preprod), con tokens de prueba: no es una oferta de inversión ni promete rendimientos. El rendimiento sale solo del alquiler que pagan los inquilinos."}
        </p>
      </div>
    </div>
  );
}
