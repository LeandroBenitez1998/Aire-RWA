"use client";

import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { buttonVariants } from "@/components/ui/button";
import { useLocale, type Locale } from "@/lib/locale";
import { cn } from "@/lib/utils";

type VideoGuide = {
  id: string;
  step: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaHref: "/demo" | "/inquilino";
};

type DemoVideosCopy = {
  heroTitle: string;
  heroLead: string;
  watchOnYoutube: string;
  videos: VideoGuide[];
};

const COPY: Record<Locale, DemoVideosCopy> = {
  es: {
    heroTitle: "Videos guía de la demo",
    heroLead:
      "Tres recorridos cortos sobre Cardano preprod para ver cómo invertir en el fondo, pagar una cuota como inquilino y retirar fondos.",
    watchOnYoutube: "Ver en YouTube",
    videos: [
      {
        id: "W862164wCPo",
        step: "Paso 1 · Inversor",
        title: "1. Invertir en el Fondo Aire",
        description:
          "Conexión con Lace en Cardano preprod, depósito de tUSDM para acuñar cuotapartes y confirmación on-chain.",
        ctaLabel: "Probar inversión en /demo",
        ctaHref: "/demo",
      },
      {
        id: "p8WLZpOPbAY",
        step: "Paso 2 · Inquilino",
        title: "2. El inquilino paga una cuota",
        description:
          "Pago desde el portal del inquilino: 75% entra como renta al fondo (sube el valor de la cuotaparte) y 25% queda bloqueado en escrow.",
        ctaLabel: "Abrir portal del inquilino",
        ctaHref: "/inquilino",
      },
      {
        id: "XDN4g1ErcAE",
        step: "Paso 3 · Liquidez",
        title: "3. Retiro de fondos del inversor",
        description:
          "Quema de cuotapartes y retiro de tUSDM desde la caja del fondo directo a la wallet del inversor.",
        ctaLabel: "Ir al portfolio en /demo",
        ctaHref: "/demo",
      },
    ],
  },
  en: {
    heroTitle: "Demo walkthrough videos",
    heroLead:
      "Three short walkthroughs on Cardano preprod showing how to invest in the fund, pay a tenant installment, and withdraw funds.",
    watchOnYoutube: "Watch on YouTube",
    videos: [
      {
        id: "W862164wCPo",
        step: "Step 1 · Investor",
        title: "1. Invest in the Aire Fund",
        description:
          "Connect Lace on Cardano preprod, deposit tUSDM to mint fund shares, and confirm on-chain.",
        ctaLabel: "Try investing on /demo",
        ctaHref: "/demo",
      },
      {
        id: "p8WLZpOPbAY",
        step: "Step 2 · Tenant",
        title: "2. Tenant pays an installment",
        description:
          "Payment from the tenant portal: 75% enters the fund as rent (raising the share price) and 25% locks in escrow.",
        ctaLabel: "Open tenant portal",
        ctaHref: "/inquilino",
      },
      {
        id: "XDN4g1ErcAE",
        step: "Step 3 · Liquidity",
        title: "3. Investor withdrawal",
        description:
          "Burn fund shares and withdraw tUSDM from the fund's cash directly to the investor's wallet.",
        ctaLabel: "Go to portfolio on /demo",
        ctaHref: "/demo",
      },
    ],
  },
};

export function DemoVideosContent() {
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
        <div className="grid gap-8">
          {c.videos.map((video) => (
            <article key={video.id} className="overflow-hidden rounded-2xl border bg-card">
              <div className="grid gap-6 p-6 lg:grid-cols-5 lg:items-center">
                <div className="aspect-video w-full overflow-hidden rounded-xl bg-black lg:col-span-3">
                  <iframe
                    className="h-full w-full border-0"
                    src={`https://www.youtube-nocookie.com/embed/${video.id}`}
                    title={video.title}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
                <div className="space-y-4 lg:col-span-2">
                  <span className="inline-block rounded-full bg-[#2f6aa8]/10 px-3 py-1 text-xs font-medium text-[#2f6aa8]">
                    {video.step}
                  </span>
                  <h2 className="text-xl font-semibold tracking-tight">{video.title}</h2>
                  <p className="text-sm text-muted-foreground">{video.description}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      href={video.ctaHref}
                      className={cn(
                        buttonVariants({ size: "sm" }),
                        "bg-[#0b2547] text-white hover:bg-[#0b2547]/90",
                      )}
                    >
                      {video.ctaLabel}
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                    <a
                      href={`https://youtu.be/${video.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-[#2f6aa8] hover:underline"
                    >
                      {c.watchOnYoutube}
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
