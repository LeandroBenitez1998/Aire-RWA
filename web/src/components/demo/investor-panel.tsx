import { formatTusdm, shortAddress } from "@/lib/format";
import type { LeaseState } from "@/app/demo/page";
import { fundAddress } from "@/lib/lease-client";

export function InvestorPanel({ view, pulse }: { view: LeaseState; pulse: number }) {
  const toFund = view != null && view.treasury === fundAddress();
  return (
    <article className="rounded-2xl border p-6">
      <h2 className="font-medium">Inversor</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {toFund
          ? "El alquiler de cada cuota va al Fondo Aire y se reparte entre sus inversores."
          : "Recibe el alquiler de cada cuota en su wallet."}
      </p>
      {view ? (
        <dl className="mt-6 space-y-4 text-sm">
          <div>
            <dt className="text-muted-foreground">{toFund ? "Cobra" : "Wallet del inversor"}</dt>
            <dd className={toFund ? undefined : "font-mono"}>{toFund ? "Fondo Aire" : shortAddress(view.treasury)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Renta recibida de este contrato</dt>
            <dd key={pulse} className="text-2xl font-semibold duration-500 animate-in zoom-in-95">
              {formatTusdm(view.rentTotal)}{" "}
              <span className="text-base font-normal text-muted-foreground">
                en {view.paid.toString()} cuotas
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{toFund ? "tUSDM en el fondo" : "Saldo tUSDM en su wallet"}</dt>
            <dd>{formatTusdm(view.treasuryBalance)}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">Leyendo la blockchain…</p>
      )}
    </article>
  );
}
