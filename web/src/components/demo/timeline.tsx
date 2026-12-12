import { scanUrl } from "@/lib/format";
import type { TimelineEntry } from "@/lib/demo-model";

// Every step of the lease is a real transaction anyone can open on Cardanoscan.
export function Timeline({
  entries,
  error,
  title = "Línea de tiempo on-chain",
}: {
  entries: TimelineEntry[] | null;
  error: string | null;
  title?: string;
}) {
  return (
    <section className="mt-6 rounded-2xl border p-6">
      <h2 className="font-medium">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Cada paso es una transacción en Cardano preprod. Abrila y verificala.
      </p>
      {error ? (
        <p role="alert" className="mt-4 text-sm break-words text-red-700 [overflow-wrap:anywhere]">
          {error}
        </p>
      ) : entries === null ? (
        <p className="mt-4 text-sm text-muted-foreground">Leyendo la blockchain…</p>
      ) : entries.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Todavía no hay transacciones.</p>
      ) : (
        <ol className="mt-4 space-y-3 border-l pl-4 text-sm">
          {entries.map((e) => (
            <li key={e.txHash} className="relative duration-500 animate-in fade-in slide-in-from-left-2">
              <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-[#2f6aa8]" />
              <span className="font-medium">{e.label}</span>{" "}
              <a
                className="font-mono text-xs text-muted-foreground underline"
                href={scanUrl("transaction", e.txHash)}
                target="_blank"
                rel="noreferrer"
              >
                {e.txHash.slice(0, 10)}…
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
