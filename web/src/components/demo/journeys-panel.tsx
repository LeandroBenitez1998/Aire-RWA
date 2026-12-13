"use client";

import { scanUrl } from "@/lib/format";
import { journeysFor } from "@/lib/journeys";
import { useLocale } from "@/lib/locale";

export function JourneysPanel() {
  const locale = useLocale();
  const en = locale === "en";
  const journeys = journeysFor(locale);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {journeys.map((j) => (
        <section key={j.id} aria-label={j.title} className="rounded-2xl border p-6">
          <h2 className="font-medium">{j.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{j.lead}</p>
          <ol className="mt-6 space-y-5 border-l pl-5">
            {j.steps.map((step, i) => (
              <li key={step.title} className="relative text-sm">
                <span className="absolute -left-[1.85rem] flex size-5 items-center justify-center rounded-full bg-[#2f6aa8] text-[10px] font-medium text-white">
                  {i + 1}
                </span>
                <p className="font-medium">{step.title}</p>
                <p className="text-muted-foreground">{step.detail}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {en ? "Signer:" : "Firma:"} {step.signer}
                  {step.tx ? (
                    <>
                      {" · "}
                      <a className="underline" href={scanUrl("transaction", step.tx)} target="_blank" rel="noreferrer">
                        {en ? "View on Cardano" : "Ver en Cardano"}
                      </a>
                    </>
                  ) : (
                    en ? " · off-chain" : " · fuera de la cadena"
                  )}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
