"use client";

import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { TokenizationComparison } from "@/components/tokenization-comparison";
import { LANDING_COPY } from "@/lib/landing-i18n";
import { useLocale } from "@/lib/locale";

export function RwaContent() {
  const locale = useLocale();
  const c = LANDING_COPY[locale].comparison;

  return (
    <main className="flex-1">
      <SiteHeader />
      <section className="bg-[#0b2547] pt-32 pb-16 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <p className="text-sm font-medium tracking-wide text-sky-300 uppercase">
            {c.eyebrow}
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-balance">
            {c.title}
          </h1>
          <p className="mt-3 max-w-2xl text-white/75">{c.lead}</p>
        </div>
      </section>
      <TokenizationComparison hideHeader />
      <SiteFooter />
    </main>
  );
}
