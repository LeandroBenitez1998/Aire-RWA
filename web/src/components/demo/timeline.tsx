import { Activity, ArrowUpRight, CheckCircle, FileText } from "lucide-react";
import { scanUrl } from "@/lib/format";
import type { TimelineEntry } from "@/lib/demo-model";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

// Adapted from Settings64 (shadcn billing-history table) to on-chain activity. Entries only
// carry a label + tx hash (no date/amount is fetched), and every listed tx is already
// confirmed on-chain, so the columns are Movimiento / Transacción / Confirmada.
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
    <section className="mt-6">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3">
          <Badge variant="secondary" className="w-fit">
            <Activity className="mr-1 size-3" />
            On-chain · Cardano preprod
          </Badge>
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">
            Cada paso es una transacción en Cardano preprod. Abrila y verificala.
          </p>
        </div>

        {error ? (
          <p role="alert" className="text-sm break-words text-red-700 [overflow-wrap:anywhere]">
            {error}
          </p>
        ) : entries === null ? (
          <p className="text-sm text-muted-foreground">Leyendo la blockchain…</p>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border bg-card p-8 text-center">
            <FileText className="size-12 text-muted-foreground" />
            <p className="text-muted-foreground">Todavía no hay transacciones.</p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="px-4">Movimiento</TableHead>
                  <TableHead className="px-4">Transacción</TableHead>
                  <TableHead className="px-4 text-center">Estado</TableHead>
                  <TableHead className="w-12 px-4 text-right">
                    <span className="sr-only">Ver en Cardanoscan</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* Newest first, like a billing history; labels were computed oldest-first. */}
                {[...entries].reverse().map((e) => (
                  <TableRow key={e.txHash} className="duration-500 animate-in fade-in">
                    <TableCell className="px-4 font-medium">{e.label}</TableCell>
                    <TableCell className="px-4 font-mono text-xs text-muted-foreground">
                      {e.txHash.slice(0, 10)}…
                    </TableCell>
                    <TableCell className="px-4 text-center">
                      <Badge
                        variant="outline"
                        className="border-emerald-500/20 bg-emerald-500/10 font-normal text-emerald-600"
                      >
                        <CheckCircle className="size-3" />
                        Confirmada
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        nativeButton={false}
                        render={
                          <a
                            href={scanUrl("transaction", e.txHash)}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Ver ${e.label} en Cardanoscan`}
                          />
                        }
                      >
                        <ArrowUpRight className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </section>
  );
}
