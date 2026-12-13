"use client";

import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useConnectedAddress } from "@/lib/wallet-session";
import MagicBento from "@/components/ui/magic-bento";
import { fundYield, sharePrice } from "@/lib/demo-model";
import { formatTusdm, friendlyError, scanUrl } from "@/lib/format";
import { getLocale, useLocale, type Locale } from "@/lib/locale";
import { toast } from "@/components/liquid-glass/glass-toast";
import { holdingValue, yieldSources, type YieldRow } from "@/lib/invest";
import {
  connectInvestor,
  readFund,
  readLease,
  sharesHeld,
  withdrawFromFund,
  type FundView,
  type Investor,
  type LeaseView,
} from "@/lib/lease-client";
import { PILOTS, pilotCopy } from "@/lib/pilots";

const POLL_MS = 10_000;
const POLL_TRIES = 18; // ~3 minutes

// undefined = loading, null = lease ended, { error } = read error.
type RawLeaseRead = LeaseView | null | undefined | { error: unknown };
type LeaseRead = LeaseView | null | undefined | string;

const pct = (n: number, locale: Locale) =>
  `${(n * 100).toLocaleString(locale === "en" ? "en-US" : "es-AR", { maximumFractionDigits: 2 })}%`;
const shareCount = (n: bigint, locale: Locale) =>
  formatTusdm(n, locale).replace(" tUSDM", "");

const STATUS_TEXT: Record<Locale, Record<YieldRow["status"], string>> = {
  es: {
    activo: "Paga alquiler al fondo",
    terminado: "Contrato terminado: ya no paga alquiler",
    "fuera del fondo": "Su alquiler no va al fondo",
    leyendo: "Leyendo el contrato…",
    error: "No pudimos leer el contrato",
  },
  en: {
    activo: "Pays rent to the fund",
    terminado: "Lease completed: no longer paying rent",
    "fuera del fondo": "Its rent does not go to the fund",
    leyendo: "Reading contract…",
    error: "Could not read contract",
  },
};

function Card({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 text-sm">
      <p className="text-xs tracking-wide text-white/60 uppercase">{label}</p>
      {children}
    </div>
  );
}

/** Horizontal bars: rent each property has paid into the fund, with the holder's cut of the next installment. */
function YieldChart({ rows, locale }: { rows: YieldRow[]; locale: Locale }) {
  const en = locale === "en";
  const max = rows.reduce((m, r) => (r.rentCollected !== null && r.rentCollected > m ? r.rentCollected : m), 0n);

  return (
    <ul
      className="flex flex-col gap-4"
      aria-label={en ? "Rent collected per property" : "Alquiler cobrado por propiedad"}
    >
      {rows.map((row) => {
        const width = row.rentCollected !== null && max > 0n ? Number((row.rentCollected * 1000n) / max) / 10 : 0;
        const active = row.status === "activo";
        const statusLabel = STATUS_TEXT[locale][row.status];
        return (
          <li
            key={row.name}
            // ponytail: native tooltip as the hover layer; swap for a custom one if the chart grows.
            title={
              row.rentCollected !== null
                ? en
                  ? `${row.name}: ${formatTusdm(row.rentCollected, locale)} rent collected`
                  : `${row.name}: ${formatTusdm(row.rentCollected, locale)} de alquiler cobrado`
                : `${row.name}: ${statusLabel}`
            }
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">{row.name}</span>
              <span className="tabular-nums">
                {row.rentCollected !== null ? formatTusdm(row.rentCollected, locale) : "—"}
              </span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-white/10">
              {width > 0 && (
                <div
                  className={`h-full rounded-full ${active ? "bg-[#6ea8e6]" : "bg-white/35"}`}
                  style={{ width: `${Math.max(width, 2)}%` }}
                />
              )}
            </div>
            <p className="mt-1.5 text-xs text-white/60">
              {statusLabel}
              {active &&
                row.yourCut > 0n &&
                (en
                  ? ` · each new installment adds ${formatTusdm(row.yourCut, locale)} to you`
                  : ` · cada cuota nueva te suma ${formatTusdm(row.yourCut, locale)}`)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

function resolveLease(raw: RawLeaseRead, locale: Locale): LeaseRead {
  if (raw && typeof raw === "object" && "error" in raw) {
    return friendlyError(raw.error, locale);
  }
  return raw;
}

export function PortfolioPanel({ onTx }: { onTx?: (hash: string) => void }) {
  const locale = useLocale();
  const en = locale === "en";
  const [fund, setFund] = useState<FundView | null | undefined>(undefined);
  const [rawLeases, setRawLeases] = useState<Record<string, RawLeaseRead>>({});
  const [investor, setInvestor] = useState<Investor | null>(null);
  const [held, setHeld] = useState(0n);
  const [busy, setBusy] = useState<"connect" | "withdraw" | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    readFund().then(setFund, (err) => {
      setFund(null);
      setError(err);
    });
    for (const pilot of PILOTS) {
      readLease(undefined, pilot.seed).then(
        (view) => setRawLeases((prev) => ({ ...prev, [pilot.id]: view })),
        (err) => setRawLeases((prev) => ({ ...prev, [pilot.id]: { error: err } })),
      );
    }
  }, []);

  const loadHeld = useCallback(async (who: Investor, current: FundView) => {
    setHeld(await sharesHeld(who, current.shareUnit));
  }, []);

  // A wallet connected elsewhere (the sidebar) connects here too; Lace already granted it.
  const connectedAddress = useConnectedAddress();
  const activeInvestor = connectedAddress && investor?.address === connectedAddress ? investor : null;
  const activeHeld = activeInvestor ? held : 0n;
  useEffect(() => {
    if (connectedAddress && fund && !activeInvestor && busy === null) void connect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect only on these changes
  }, [connectedAddress, fund]);

  async function connect() {
    if (!fund) return;
    setBusy("connect");
    setError(null);
    try {
      const who = await connectInvestor();
      setInvestor(who);
      await loadHeld(who, fund);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  }

  async function withdrawAll() {
    if (!activeInvestor || !fund || activeHeld <= 0n) return;
    setBusy("withdraw");
    setError(null);
    setTxHash(null);
    try {
      const payout = holdingValue(activeHeld, fund.value, fund.shares);
      const hash = await withdrawFromFund(activeInvestor, activeHeld);
      setTxHash(hash);
      onTx?.(hash);
      // Wait until the chain shows the burned shares.
      for (let i = 0; i < POLL_TRIES; i++) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const next = await readFund().catch(() => undefined);
        if (next && next.shares !== fund.shares) {
          setFund(next);
          // Withdraw takes every share. Lace's balance lags the chain by a few seconds,
          // so the chain's answer wins instead of asking the wallet again.
          setHeld(0n);
          const l = getLocale();
          toast.success(
            l === "en" ? "Withdrawal credited to your wallet" : "Retiro acreditado en tu wallet",
            {
              description:
                l === "en"
                  ? `You received ${formatTusdm(payout, l)} from the Aire Fund.`
                  : `Recibiste ${formatTusdm(payout, l)} del Fondo Aire.`,
              action: {
                label: l === "en" ? "View on Cardanoscan" : "Ver en Cardanoscan",
                onAction: () => window.open(scanUrl("transaction", hash), "_blank"),
              },
            },
          );
          break;
        }
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  }

  const errorText = error ? friendlyError(error, locale) : null;

  if (fund === undefined) {
    return (
      <p className="text-sm text-muted-foreground">
        {en ? "Reading fund on preprod…" : "Leyendo el fondo en preprod…"}
      </p>
    );
  }
  if (fund === null) {
    return (
      <article className="rounded-2xl border p-6 text-sm">
        <p>
          {errorText ??
            (en
              ? "The fund is not configured (NEXT_PUBLIC_FUND_SEED)."
              : "El fondo no está configurado (NEXT_PUBLIC_FUND_SEED).")}
        </p>
      </article>
    );
  }

  const price = sharePrice(fund.value, fund.shares);
  const value = holdingValue(activeHeld, fund.value, fund.shares);
  const part = fund.shares > 0n ? Number(activeHeld) / Number(fund.shares) : 0;
  const rows = yieldSources(
    PILOTS.map((p) => {
      const c = pilotCopy(p, locale);
      return { name: `${c.name} · ${c.zone}`, lease: resolveLease(rawLeases[p.id], locale) };
    }),
    fund.address,
    { held: activeHeld, total: fund.shares },
  );
  const rentNext = rows.reduce((sum, r) => sum + r.rentPerInstallment, 0n);
  const perRound = fundYield(rentNext, fund.value);
  const cutNext = rows.reduce((sum, r) => sum + r.yourCut, 0n);

  const position = (
    <Card label={en ? "Your position" : "Tu posición"}>
      {!activeInvestor ? (
        <>
          <p className="text-white/70">
            {en
              ? "Connect Lace (preprod) to see your fund shares and withdraw them."
              : "Conectá Lace (preprod) para ver tus cuotapartes y retirarlas."}
          </p>
          <button
            type="button"
            className="w-fit rounded-full bg-white px-4 py-2 font-medium text-[#0b2547] disabled:opacity-40"
            disabled={busy !== null}
            onClick={() => void connect()}
          >
            {busy === "connect"
              ? en
                ? "Confirm in Lace…"
                : "Confirmá en Lace…"
              : en
                ? "Connect Lace"
                : "Conectar Lace"}
          </button>
        </>
      ) : (
        <>
          <p className="text-3xl font-semibold tabular-nums">{formatTusdm(value, locale)}</p>
          {/* The wallet address lives in the sidebar; here only what the position is worth. */}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-white/60">{en ? "Shares" : "Cuotapartes"}</dt>
              <dd className="text-sm">{shareCount(activeHeld, locale)}</dd>
            </div>
            <div>
              <dt className="text-white/60">{en ? "Of the fund" : "Del fondo"}</dt>
              <dd className="text-sm">{pct(part, locale)}</dd>
            </div>
          </dl>
          {activeHeld > 0n ? (
            <button
              type="button"
              className="mt-auto w-fit rounded-full border border-white/30 px-4 py-2 hover:bg-white/10 disabled:opacity-40"
              disabled={busy !== null}
              onClick={() => void withdrawAll()}
            >
              {busy === "withdraw"
                ? en
                  ? "Withdrawing…"
                  : "Retirando…"
                : en
                  ? `Withdraw all (${formatTusdm(value, locale)})`
                  : `Retirar todo (${formatTusdm(value, locale)})`}
            </button>
          ) : (
            <p className="mt-auto text-white/60">
              {en
                ? "You don't hold any shares yet: invest from a property card."
                : "Todavía no tenés cuotapartes: invertí desde una propiedad."}
            </p>
          )}
        </>
      )}
      {txHash && (
        <p className="text-xs">
          <a className="underline" href={scanUrl("transaction", txHash)} target="_blank" rel="noreferrer">
            {en ? "View transaction" : "Ver la transacción"}
          </a>
          {busy === "withdraw"
            ? en
              ? " · awaiting confirmation…"
              : " · esperando confirmación…"
            : en
              ? " · also listed in Activity."
              : " · también figura en Actividad."}
        </p>
      )}
      {errorText && <p className="text-xs text-red-300">{errorText}</p>}
    </Card>
  );

  return (
    <div className="space-y-4">
      <MagicBento
        columns={4}
        rowHeight={190}
        gap={12}
        radius={20}
        theme="dark"
        glowColor="#6ea8e6"
        spotlightRadius={360}
        textAutoHide={false}
        style={
          {
            "--mb-surface": "linear-gradient(180deg, #123a6b 0%, #0b2547 100%)",
            "--mb-edge": "rgba(235, 245, 255, 0.12)",
          } as CSSProperties
        }
        items={[
          { id: "posicion", colSpan: 2, content: position },
          {
            id: "rendimiento",
            colSpan: 2,
            rowSpan: 2,
            content: (
              <Card label={en ? "What generates your yield" : "Qué te genera rendimiento"}>
                <p className="text-white/70">
                  {en
                    ? "Rent from each property enters the fund and raises the value of your share."
                    : "El alquiler de cada propiedad entra al fondo y sube el valor de tu cuotaparte."}
                </p>
                <YieldChart rows={rows} locale={locale} />
                {activeInvestor && cutNext > 0n && (
                  <p className="mt-auto rounded-xl bg-white/10 px-3 py-2 text-xs">
                    {en
                      ? `If each active property pays one more installment, your cut grows by ${formatTusdm(cutNext, locale)}.`
                      : `Si cada propiedad activa paga una cuota más, a vos te suma ${formatTusdm(cutNext, locale)}.`}
                  </p>
                )}
              </Card>
            ),
          },
          {
            id: "cuotaparte",
            content: (
              <Card label={en ? "Share price" : "Valor de la cuotaparte"}>
                <p className="text-2xl font-semibold tabular-nums">
                  {price.toLocaleString(en ? "en-US" : "es-AR", { maximumFractionDigits: 4 })}
                </p>
                <p className="text-white/70">
                  tUSDM ·{" "}
                  <span className="text-[#9cc6f0]">
                    {price >= 1 ? "+" : ""}
                    {pct(price - 1, locale)}
                  </span>{" "}
                  {en ? "since launch" : "desde el inicio"}
                </p>
              </Card>
            ),
          },
          {
            id: "por-cuota",
            content: (
              <Card label={en ? "Yield per payment round" : "Rendimiento por ronda de cuotas"}>
                <p className="text-2xl font-semibold tabular-nums">
                  {perRound ? pct(perRound.perInstallment, locale) : "—"}
                </p>
                <p className="text-white/70">
                  {en
                    ? "What all active properties add when paying an installment."
                    : "Lo que suma al fondo que paguen todas las propiedades activas."}
                </p>
              </Card>
            ),
          },
          {
            id: "fondo",
            colSpan: 2,
            content: (
              <Card label={en ? "Aire Fund" : "Fondo Aire"}>
                <dl className="space-y-2">
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">{en ? "Total in fund" : "Total en el fondo"}</dt>
                    <dd className="tabular-nums">{formatTusdm(fund.value, locale)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">{en ? "Cash" : "En caja"}</dt>
                    <dd className="tabular-nums">{formatTusdm(fund.assets, locale)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">
                      {en ? "Deployed in homes (at cost)" : "Invertido en casas (al costo)"}
                    </dt>
                    <dd className="tabular-nums">{formatTusdm(fund.deployed, locale)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">
                      {en ? "Shares issued" : "Cuotapartes emitidas"}
                    </dt>
                    <dd className="tabular-nums">{shareCount(fund.shares, locale)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">{en ? "On Cardano" : "En Cardano"}</dt>
                    <dd className="flex gap-3">
                      <a className="underline" href={scanUrl("address", fund.address)} target="_blank" rel="noreferrer" title={fund.address}>
                        {en ? "Contract ↗" : "Contrato ↗"}
                      </a>
                      <a className="underline" href={scanUrl("token", fund.shareUnit)} target="_blank" rel="noreferrer">
                        {en ? "Share token ↗" : "Cuotaparte ↗"}
                      </a>
                    </dd>
                  </div>
                </dl>
              </Card>
            ),
          },
        ]}
      />
      <p className="text-xs text-muted-foreground">
        {en
          ? "Testnet (preprod) with test tokens: not an investment offer and does not guarantee returns. Yield comes solely from tenant rent. Reference yield: ~12% APR in USD, based on seller financing advertised by real owners."
          : "Testnet (preprod), con tokens de prueba: no es una oferta de inversión ni promete rendimientos. El rendimiento sale solo del alquiler que pagan los inquilinos. Rendimiento de referencia: ~12% anual en USD, según la financiación que ofrecen dueños reales."}
      </p>
    </div>
  );
}
