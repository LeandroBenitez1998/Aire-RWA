"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatTusdm } from "@/lib/format";
import { splitPercent } from "@/lib/demo-model";
import { contractNotice, contractSections, type ContractTerms } from "@/lib/contract-template";
import { useLocale, type Locale } from "@/lib/locale";
import type { LeaseState } from "@/components/demo/demo-app";

/** Terms read from the lease on chain; empty when it is not loaded, so the clauses show blanks. */
function termsFrom(view: LeaseState, locale: Locale): ContractTerms {
  if (!view) return {};
  return {
    installment: formatTusdm(view.installment, locale),
    rent: formatTusdm(view.installment - view.share, locale),
    equity: formatTusdm(view.share, locale),
    equityPercent: splitPercent(view),
    target: formatTusdm(view.target, locale),
    installmentsToTarget: view.share > 0n ? Number((view.target + view.share - 1n) / view.share) : undefined,
    escrowAddress: view.escrowAddress,
    residentAddress: view.resident,
  };
}

export function ContractPanel({ view }: { view: LeaseState }) {
  const locale = useLocale();
  const en = locale === "en";
  const sections = contractSections(termsFrom(view, locale), locale);

  return (
    <article className="max-w-3xl rounded-2xl border p-6 md:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <p className="max-w-xl rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
          {contractNotice(locale)}
        </p>
        <Button variant="outline" onClick={() => window.print()}>
          <Printer aria-hidden className="size-4" />
          {en ? "Print or save PDF" : "Imprimir o guardar PDF"}
        </Button>
      </div>

      <h2 className="mt-8 text-center text-xl font-semibold tracking-tight print:mt-0">
        {en
          ? "RESIDENTIAL LEASE AGREEMENT WITH PURCHASE OPTION"
          : "CONTRATO DE LOCACIÓN PARA USO HABITACIONAL CON OPCIÓN DE COMPRA"}
      </h2>
      <p className="mt-6 text-sm leading-relaxed">
        {en
          ? "In the city of ____________, Province of ____________, on the ____ day of ____________, ______."
          : "En la ciudad de ____________, Provincia de ____________, a los ____ días del mes de ____________ del año ______."}
      </p>

      {sections.map((s) => (
        <section key={s.id} aria-labelledby={`clausula-${s.id}`} className="mt-6 break-inside-avoid">
          <h3 id={`clausula-${s.id}`} className="text-sm font-semibold">
            {s.title}
          </h3>
          {s.paragraphs.map((p) => (
            <p key={p} className="mt-2 text-sm leading-relaxed break-words text-foreground/90">
              {p}
            </p>
          ))}
        </section>
      ))}

      <div className="mt-16 grid grid-cols-2 gap-10 text-center text-sm break-inside-avoid">
        {(en ? ["LANDLORD", "TENANT"] : ["LOCADOR/A", "LOCATARIO/A"]).map((who) => (
          <div key={who}>
            <div className="border-t border-foreground pt-2 font-semibold">{who}</div>
            <p className="mt-2 text-left text-muted-foreground">{en ? "Name:" : "Nombre:"}</p>
            <p className="mt-2 text-left text-muted-foreground">{en ? "ID:" : "D.N.I.:"}</p>
          </div>
        ))}
      </div>
    </article>
  );
}
