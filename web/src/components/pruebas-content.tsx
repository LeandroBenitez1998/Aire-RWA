"use client";

import { ExternalLink } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { code, preprodTx } from "@/lib/links";
import { useLocale, type Locale } from "@/lib/locale";

type ProofItem = { label: string; detail: string; hash: string };

type PruebasCopy = {
  heroTitle: string;
  heroLead: string;
  evidence: ProofItem[];
  allLink: string;
};

const COPY: Record<Locale, PruebasCopy> = {
  es: {
    heroTitle: "Verificalo en la cadena",
    heroLead:
      "Corrido en Cardano preprod con tres wallets distintas: residente, operador y propietario. Cada transacción se puede abrir en Cardanoscan.",
    evidence: [
      {
        label: "Contrato completado",
        detail: "Dos cuotas pagadas por el residente; el ahorro va al propietario.",
        hash: "d2b2ba699c9c4b059610e7157529660097ff0897d53b031eccc3a7536a6f714f",
      },
      {
        label: "Salida del residente",
        detail: "El ahorro vuelve a la wallet del residente y se queman sus tokens.",
        hash: "1aefc9b29600f6a34e2ad392bc04793e41dba9b85913a8fd25c43e292dd3f16f",
      },
      {
        label: "Salida con el protocolo en pausa",
        detail: "Un pago en pausa fue rechazado por el contrato; la salida igual funcionó.",
        hash: "bf311e2524ab0acec4b0a5af13437c8a82a176e976f005a05bd845fd7809554c",
      },
    ],
    allLink: "Todas las transacciones, policy IDs y addresses",
  },
  en: {
    heroTitle: "Verify on-chain",
    heroLead:
      "Executed on Cardano preprod with three separate wallets: resident, operator, and owner. Every transaction opens directly in Cardanoscan.",
    evidence: [
      {
        label: "Lease completed",
        detail: "Two installments paid by the resident; accumulated savings transfer to the owner.",
        hash: "d2b2ba699c9c4b059610e7157529660097ff0897d53b031eccc3a7536a6f714f",
      },
      {
        label: "Resident exit",
        detail: "Savings return to the resident's wallet and their equity tokens are burned.",
        hash: "1aefc9b29600f6a34e2ad392bc04793e41dba9b85913a8fd25c43e292dd3f16f",
      },
      {
        label: "Exit while protocol is paused",
        detail: "A payment during pause was rejected by the validator; exit still succeeded.",
        hash: "bf311e2524ab0acec4b0a5af13437c8a82a176e976f005a05bd845fd7809554c",
      },
    ],
    allLink: "All transactions, policy IDs, and addresses",
  },
};

export function PruebasContent() {
  const locale = useLocale();
  const c = COPY[locale];

  return (
    <main className="flex-1">
      <SiteHeader />
      <section className="bg-[#0b2547] pt-32 pb-16 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <h1 className="text-4xl font-semibold tracking-tight">{c.heroTitle}</h1>
          <p className="mt-3 max-w-2xl text-white/75">{c.heroLead}</p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 py-16">
        <ul className="divide-y rounded-2xl border">
          {c.evidence.map(({ label, detail, hash }) => (
            <li key={hash} className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <p className="font-medium">{label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
              </div>
              <a
                href={preprodTx(hash)}
                className="inline-flex items-center gap-1 font-mono text-sm text-[#2f6aa8] hover:underline"
              >
                {hash.slice(0, 8)}…{hash.slice(-4)}
                <ExternalLink className="size-4" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
        <a
          href={code("docs/preprod.md")}
          className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-[#2f6aa8] hover:underline"
        >
          {c.allLink}
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </section>
      <SiteFooter />
    </main>
  );
}
