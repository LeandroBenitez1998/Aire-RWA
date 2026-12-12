"use client";

import { useCallback, useEffect, useState } from "react";
import { payoutFor } from "aire-off-chain";
import { Button } from "@/components/ui/button";
import { fundYield, sharePrice } from "@/lib/demo-model";
import { formatTusdm, friendlyError, parseTusdm, scanUrl, shortAddress } from "@/lib/format";
import {
  connectInvestor,
  depositToFund,
  readFund,
  sharesHeld,
  withdrawFromFund,
  type FundView,
  type Investor,
  type LeaseView,
} from "@/lib/lease-client";

const POLL_MS = 10_000;
const POLL_TRIES = 18; // ~3 minutes

const pct = (n: number) => `${(n * 100).toLocaleString("es-AR", { maximumFractionDigits: 2 })}%`;
const price = (n: number) => n.toLocaleString("es-AR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });

export function FundPanel({ lease, onTx }: { lease: LeaseView | null; onTx: (hash: string) => void }) {
  const [fund, setFund] = useState<FundView | null | undefined>(undefined);
  const [investor, setInvestor] = useState<Investor | null>(null);
  const [mine, setMine] = useState(0n);
  const [deposit, setDeposit] = useState("");
  const [withdraw, setWithdraw] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await readFund();
      setFund(next);
      return next;
    } catch (err) {
      setError(friendlyError(err));
      return undefined;
    }
  }, []);

  useEffect(() => {
    readFund().then(setFund, (err) => setError(friendlyError(err)));
  }, []);

  useEffect(() => {
    if (investor && fund) void sharesHeld(investor, fund.shareUnit).then(setMine, () => setMine(0n));
  }, [investor, fund]);

  async function connect() {
    setError(null);
    try {
      setInvestor(await connectInvestor());
    } catch (err) {
      setError(friendlyError(err));
    }
  }

  async function run(label: string, action: (i: Investor) => Promise<string>) {
    if (!investor || !fund) return;
    setBusy(label);
    setError(null);
    setTxHash(null);
    try {
      const hash = await action(investor);
      setTxHash(hash);
      onTx(hash);
      // Wait until the chain shows the new share supply.
      for (let i = 0; i < POLL_TRIES; i++) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        const next = await refresh();
        if (next != null && next.shares !== fund.shares) break;
      }
      setDeposit("");
      setWithdraw("");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(null);
    }
  }

  if (fund === undefined && error === null) {
    return <p className="text-sm text-muted-foreground">Leyendo el fondo en preprod…</p>;
  }
  if (fund === null || fund === undefined) {
    return (
      <article className="rounded-2xl border p-6 text-sm">
        <p>{error ?? "El fondo no está configurado (NEXT_PUBLIC_FUND_SEED)."}</p>
      </article>
    );
  }

  const value = sharePrice(fund.assets, fund.shares);
  // Rent feeds the fund only when the demo lease names the fund as its treasury.
  const feeding = lease !== null && lease.treasury === fund.address;
  const yieldNow = feeding ? fundYield(lease.rent, fund.assets) : null;
  const depositAmount = parseTusdm(deposit);
  const burnAmount = parseTusdm(withdraw);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <article className="rounded-2xl border p-6">
        <h2 className="font-medium">Fondo Aire</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Cada cuota del inquilino paga alquiler al fondo: sube el valor de cada cuotaparte. Las
          cuotapartes son tokens nativos de Cardano: se ven y se transfieren desde cualquier wallet.
        </p>
        <dl className="mt-6 space-y-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Total en el fondo</dt>
            <dd>{formatTusdm(fund.assets)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Valor de la cuotaparte</dt>
            <dd>
              {price(value)} tUSDM{" "}
              <span className="text-[#2f6aa8]">({value >= 1 ? "+" : ""}{pct(value - 1)})</span>
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Rendimiento por cuota</dt>
            <dd>{yieldNow ? pct(yieldNow.perInstallment) : "—"}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Token de la cuotaparte</dt>
            <dd>
              <a className="font-mono underline" href={scanUrl("token", fund.shareUnit)} target="_blank" rel="noreferrer">
                share
              </a>
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Contrato del fondo</dt>
            <dd>
              <a className="font-mono underline" href={scanUrl("address", fund.address)} target="_blank" rel="noreferrer">
                {shortAddress(fund.address)}
              </a>
            </dd>
          </div>
        </dl>
        <p className="mt-6 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
          Rendimiento de referencia: ~12% anual en USD, según la financiación que ofrecen dueños reales.
        </p>
      </article>

      <article className="rounded-2xl border p-6">
        <h2 className="font-medium">Tu inversión</h2>
        {!investor ? (
          <>
            <p className="mt-1 text-sm text-muted-foreground">Conectá Lace (preprod) para invertir tUSDM.</p>
            <Button className="mt-6" onClick={connect}>
              Conectar Lace
            </Button>
          </>
        ) : (
          <>
            <dl className="mt-6 space-y-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Tus cuotapartes</dt>
                <dd>{formatTusdm(mine).replace(" tUSDM", "")}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Valen hoy</dt>
                <dd>{formatTusdm(payoutFor(mine, fund.assets, fund.shares))}</dd>
              </div>
            </dl>

            <form
              className="mt-6 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (depositAmount) void run("deposit", (i) => depositToFund(i, depositAmount));
              }}
            >
              <input
                className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                aria-label="Monto a invertir en tUSDM"
                inputMode="decimal"
                placeholder="tUSDM, ej. 10"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
              />
              <Button type="submit" disabled={busy !== null || depositAmount === null}>
                {busy === "deposit" ? "Invirtiendo…" : "Invertir"}
              </Button>
            </form>

            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (burnAmount) void run("withdraw", (i) => withdrawFromFund(i, burnAmount));
              }}
            >
              <input
                className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                aria-label="Cuotapartes a retirar"
                inputMode="decimal"
                placeholder="Cuotapartes"
                value={withdraw}
                onChange={(e) => setWithdraw(e.target.value)}
              />
              <Button
                type="submit"
                variant="outline"
                disabled={busy !== null || burnAmount === null || burnAmount > mine}
              >
                {busy === "withdraw" ? "Retirando…" : "Retirar"}
              </Button>
            </form>
          </>
        )}

        {txHash && (
          <p className="mt-4 text-sm">
            Transacción enviada:{" "}
            <a className="underline" href={scanUrl("transaction", txHash)} target="_blank" rel="noreferrer">
              ver en Cardanoscan
            </a>
          </p>
        )}
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <p className="mt-6 text-xs text-muted-foreground">
          Testnet (preprod), no es una oferta de inversión ni promete rendimientos. El rendimiento sale solo del
          alquiler que paga el inquilino; en la vida real los depósitos comprarían la vivienda.
        </p>
      </article>
    </div>
  );
}
