import { formatTusdm } from "@/lib/format";
import type { LeaseState } from "@/app/demo/page";

const short = (addr: string) => `${addr.slice(0, 14)}…${addr.slice(-8)}`;

export function InvestorPanel({ view }: { view: LeaseState }) {
  return (
    <article className="rounded-2xl border p-6">
      <h2 className="font-medium">Inversor</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Recibe el alquiler de cada cuota en su wallet.
      </p>
      {view ? (
        <dl className="mt-6 space-y-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Wallet del inversor</dt>
            <dd className="font-mono">{short(view.treasury)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Renta recibida de este contrato</dt>
            <dd className="text-2xl font-semibold">
              {formatTusdm(view.rentTotal)}{" "}
              <span className="text-base font-normal text-muted-foreground">
                en {view.paid.toString()} cuotas
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Saldo tUSDM en su wallet</dt>
            <dd>{formatTusdm(view.treasuryBalance)}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-6 text-sm text-muted-foreground">Leyendo la blockchain…</p>
      )}
    </article>
  );
}
