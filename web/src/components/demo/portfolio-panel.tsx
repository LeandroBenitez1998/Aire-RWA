"use client";

import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useConnectedAddress } from "@/lib/wallet-session";
import MagicBento from "@/components/ui/magic-bento";
import { fundYield, sharePrice } from "@/lib/demo-model";
import { formatTusdm, friendlyError, scanUrl } from "@/lib/format";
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
import { PILOTS } from "@/lib/pilots";

const POLL_MS = 10_000;
const POLL_TRIES = 18; // ~3 minutes

// undefined = loading, null = lease ended, string = read error.
type LeaseRead = LeaseView | null | undefined | string;

const pct = (n: number) => `${(n * 100).toLocaleString("es-AR", { maximumFractionDigits: 2 })}%`;
const shareCount = (n: bigint) => formatTusdm(n).replace(" tUSDM", "");

const STATUS_TEXT: Record<YieldRow["status"], string> = {
  activo: "Paga alquiler al fondo",
  terminado: "Contrato terminado: ya no paga alquiler",
  "fuera del fondo": "Su alquiler no va al fondo",
  leyendo: "Leyendo el contrato…",
  error: "No pudimos leer el contrato",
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
function YieldChart({ rows }: { rows: YieldRow[] }) {
  const max = rows.reduce((m, r) => (r.rentCollected !== null && r.rentCollected > m ? r.rentCollected : m), 0n);
  return (
    <ul className="flex flex-col gap-4" aria-label="Alquiler cobrado por propiedad">
      {rows.map((row) => {
        const width = row.rentCollected !== null && max > 0n ? Number((row.rentCollected * 1000n) / max) / 10 : 0;
        const active = row.status === "activo";
        return (
          <li
            key={row.name}
            // ponytail: native tooltip as the hover layer; swap for a custom one if the chart grows.
            title={
              row.rentCollected !== null
                ? `${row.name}: ${formatTusdm(row.rentCollected)} de alquiler cobrado`
                : `${row.name}: ${STATUS_TEXT[row.status]}`
            }
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-medium">{row.name}</span>
              <span className="tabular-nums">{row.rentCollected !== null ? formatTusdm(row.rentCollected) : "—"}</span>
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
              {STATUS_TEXT[row.status]}
              {active && row.yourCut > 0n && ` · cada cuota nueva te suma ${formatTusdm(row.yourCut)}`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function PortfolioPanel({ onTx }: { onTx?: (hash: string) => void }) {
  const [fund, setFund] = useState<FundView | null | undefined>(undefined);
  const [leases, setLeases] = useState<Record<string, LeaseRead>>({});
  const [investor, setInvestor] = useState<Investor | null>(null);
  const [held, setHeld] = useState(0n);
  const [busy, setBusy] = useState<"connect" | "withdraw" | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    readFund().then(setFund, (err) => {
      setFund(null);
      setError(friendlyError(err));
    });
    for (const pilot of PILOTS) {
      readLease(undefined, pilot.seed).then(
        (view) => setLeases((prev) => ({ ...prev, [pilot.id]: view })),
        (err) => setLeases((prev) => ({ ...prev, [pilot.id]: friendlyError(err) })),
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
      setError(friendlyError(err));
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
          toast.success("Retiro acreditado en tu wallet", {
            description: `Recibiste ${formatTusdm(payout)} del Fondo Aire.`,
            action: { label: "Ver en Cardanoscan", onAction: () => window.open(scanUrl("transaction", hash), "_blank") },
          });
          break;
        }
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(null);
    }
  }

  if (fund === undefined) return <p className="text-sm text-muted-foreground">Leyendo el fondo en preprod…</p>;
  if (fund === null) {
    return (
      <article className="rounded-2xl border p-6 text-sm">
        <p>{error ?? "El fondo no está configurado (NEXT_PUBLIC_FUND_SEED)."}</p>
      </article>
    );
  }

  const price = sharePrice(fund.value, fund.shares);
  const value = holdingValue(activeHeld, fund.value, fund.shares);
  const part = fund.shares > 0n ? Number(activeHeld) / Number(fund.shares) : 0;
  const rows = yieldSources(
    PILOTS.map((p) => ({ name: `${p.name} · ${p.zone}`, lease: leases[p.id] })),
    fund.address,
    { held: activeHeld, total: fund.shares },
  );
  const rentNext = rows.reduce((sum, r) => sum + r.rentPerInstallment, 0n);
  const perRound = fundYield(rentNext, fund.value);
  const cutNext = rows.reduce((sum, r) => sum + r.yourCut, 0n);

  const position = (
    <Card label="Tu posición">
      {!activeInvestor ? (
        <>
          <p className="text-white/70">Conectá Lace (preprod) para ver tus cuotapartes y retirarlas.</p>
          <button
            type="button"
            className="w-fit rounded-full bg-white px-4 py-2 font-medium text-[#0b2547] disabled:opacity-40"
            disabled={busy !== null}
            onClick={() => void connect()}
          >
            {busy === "connect" ? "Confirmá en Lace…" : "Conectar Lace"}
          </button>
        </>
      ) : (
        <>
          <p className="text-3xl font-semibold tabular-nums">{formatTusdm(value)}</p>
          {/* The wallet address lives in the sidebar; here only what the position is worth. */}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-white/60">Cuotapartes</dt>
              <dd className="text-sm">{shareCount(activeHeld)}</dd>
            </div>
            <div>
              <dt className="text-white/60">Del fondo</dt>
              <dd className="text-sm">{pct(part)}</dd>
            </div>
          </dl>
          {activeHeld > 0n ? (
            <button
              type="button"
              className="mt-auto w-fit rounded-full border border-white/30 px-4 py-2 hover:bg-white/10 disabled:opacity-40"
              disabled={busy !== null}
              onClick={() => void withdrawAll()}
            >
              {busy === "withdraw" ? "Retirando…" : `Retirar todo (${formatTusdm(value)})`}
            </button>
          ) : (
            <p className="mt-auto text-white/60">Todavía no tenés cuotapartes: invertí desde una propiedad.</p>
          )}
        </>
      )}
      {txHash && (
        <p className="text-xs">
          <a className="underline" href={scanUrl("transaction", txHash)} target="_blank" rel="noreferrer">
            Ver la transacción
          </a>
          {busy === "withdraw" ? " · esperando confirmación…" : " · también figura en Actividad."}
        </p>
      )}
      {error && <p className="text-xs text-red-300">{error}</p>}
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
              <Card label="Qué te genera rendimiento">
                <p className="text-white/70">
                  El alquiler de cada propiedad entra al fondo y sube el valor de tu cuotaparte.
                </p>
                <YieldChart rows={rows} />
                {activeInvestor && cutNext > 0n && (
                  <p className="mt-auto rounded-xl bg-white/10 px-3 py-2 text-xs">
                    Si cada propiedad activa paga una cuota más, a vos te suma {formatTusdm(cutNext)}.
                  </p>
                )}
              </Card>
            ),
          },
          {
            id: "cuotaparte",
            content: (
              <Card label="Valor de la cuotaparte">
                <p className="text-2xl font-semibold tabular-nums">{price.toLocaleString("es-AR", { maximumFractionDigits: 4 })}</p>
                <p className="text-white/70">
                  tUSDM · <span className="text-[#9cc6f0]">{price >= 1 ? "+" : ""}{pct(price - 1)}</span> desde el inicio
                </p>
              </Card>
            ),
          },
          {
            id: "por-cuota",
            content: (
              <Card label="Rendimiento por ronda de cuotas">
                <p className="text-2xl font-semibold tabular-nums">{perRound ? pct(perRound.perInstallment) : "—"}</p>
                <p className="text-white/70">Lo que suma al fondo que paguen todas las propiedades activas.</p>
              </Card>
            ),
          },
          {
            id: "fondo",
            colSpan: 2,
            content: (
              <Card label="Fondo Aire">
                <dl className="space-y-2">
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">Total en el fondo</dt>
                    <dd className="tabular-nums">{formatTusdm(fund.value)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">En caja</dt>
                    <dd className="tabular-nums">{formatTusdm(fund.assets)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">Invertido en casas (al costo)</dt>
                    <dd className="tabular-nums">{formatTusdm(fund.deployed)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">Cuotapartes emitidas</dt>
                    <dd className="tabular-nums">{shareCount(fund.shares)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-white/60">En Cardano</dt>
                    <dd className="flex gap-3">
                      <a className="underline" href={scanUrl("address", fund.address)} target="_blank" rel="noreferrer" title={fund.address}>
                        Contrato ↗
                      </a>
                      <a className="underline" href={scanUrl("token", fund.shareUnit)} target="_blank" rel="noreferrer">
                        Cuotaparte ↗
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
        Testnet (preprod), con tokens de prueba: no es una oferta de inversión ni promete rendimientos. El rendimiento
        sale solo del alquiler que pagan los inquilinos. Rendimiento de referencia: ~12% anual en USD, según la
        financiación que ofrecen dueños reales.
      </p>
    </div>
  );
}
