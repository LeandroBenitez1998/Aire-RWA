"use client";

import Link from "next/link";
import { ArrowRight, ChevronDown, ExternalLink, LineChart, Lock, PauseCircle, ShieldCheck } from "lucide-react";
import { CloudShader } from "@/components/ui/cloud-shader";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import InkOrbitFeatures from "@/components/ui/ink-orbit-features";
import { TokenizationComparison } from "@/components/tokenization-comparison";
import { PilotPropertyCard } from "@/components/ui/card-14";
import { LANDING_COPY } from "@/lib/landing-i18n";
import { useLocale } from "@/lib/locale";
import { REPO, code } from "@/lib/links";

const GUARANTEE_ICONS = [Lock, PauseCircle, ShieldCheck, LineChart] as const;

export function LandingPage() {
  const locale = useLocale();
  const copy = LANDING_COPY[locale];

  return (
    <main className="flex-1">
      <SiteHeader />
      <section className="relative isolate flex min-h-svh items-center overflow-hidden bg-[#3a78b8]">
        <CloudShader
          className="absolute inset-0 -z-10 min-h-0"
          skyTopColor="#0f3466"
          skyBottomColor="#3a78b8"
        />
        {/* Soft veil so copy stays legible over bright clouds */}
        <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#0b2547]/55 via-[#0b2547]/20 to-transparent" />

        <div className="mx-auto w-full max-w-6xl px-6 py-24">
          <p className="mb-6 inline-flex rounded-full border border-white/30 bg-white/15 px-3 py-1 text-xs font-medium tracking-wide text-white uppercase backdrop-blur">
            {copy.hero.badge}
          </p>
          <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-balance text-white sm:text-7xl">
            {copy.hero.title}
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-white/85">
            {copy.hero.lead}
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <a
              href="/demo"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 bg-white px-5 text-[#0b2547] hover:bg-white/90",
              )}
            >
              {copy.hero.primaryCta} <ArrowRight data-icon="inline-end" />
            </a>
            <a
              href="#como-funciona"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 border-white/40 bg-white/10 px-5 text-white backdrop-blur hover:bg-white/20 hover:text-white",
              )}
            >
              {copy.hero.howItWorksCta}
            </a>
            <a
              href="/pruebas"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 border-white/40 bg-white/10 px-5 text-white backdrop-blur hover:bg-white/20 hover:text-white",
              )}
            >
              {copy.hero.demoCta}
            </a>
          </div>
        </div>
      </section>

      <section id="problema" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="max-w-2xl">
            <p className="text-sm font-medium tracking-wide text-[#2f6aa8] uppercase">
              {copy.problem.eyebrow}
            </p>
            <p className="mt-4 text-2xl font-medium tracking-tight text-balance sm:text-3xl">
              {copy.problem.body}
            </p>
            <Link
              href="/validacion"
              className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-[#2f6aa8] hover:underline"
            >
              {copy.problem.link} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="flex w-full justify-center lg:justify-end">
            <PilotPropertyCard />
          </div>
        </div>
      </section>

      <section id="como-funciona" className="scroll-mt-24">
        <InkOrbitFeatures theme="light" brand="Aire" {...copy.howItWorks} />
      </section>

      <section id="garantias" className="scroll-mt-24 bg-[#f3f8fd] py-24">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-3xl font-semibold tracking-tight">{copy.guarantees.title}</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">{copy.guarantees.lead}</p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {copy.guarantees.items.map(({ title, body }, i) => {
              const Icon = GUARANTEE_ICONS[i] ?? Lock;
              return (
                <article key={title} className="rounded-2xl border bg-white p-6">
                  <Icon className="size-6 text-[#2f6aa8]" aria-hidden="true" />
                  <h3 className="mt-4 font-medium">{title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{body}</p>
                </article>
              );
            })}
          </div>
          <a
            href={code("on-chain/validators/lease.ak")}
            className="mt-8 inline-flex items-center gap-1 text-sm font-medium text-[#2f6aa8] hover:underline"
          >
            {copy.guarantees.link} <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section id="modelo" className="scroll-mt-24 bg-[#f3f8fd] py-24">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">
              {copy.model.ownersTitle}
            </h2>
            <p className="mt-3 text-muted-foreground">{copy.model.ownersBody}</p>
          </div>
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">
              {copy.model.revenueTitle}
            </h2>
            <p className="mt-3 text-muted-foreground">{copy.model.revenueBody}</p>
          </div>
        </div>
      </section>

      <section id="proximo-paso" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-24">
        <p className="text-sm font-medium tracking-wide text-[#2f6aa8] uppercase">
          {copy.nextStep.eyebrow}
        </p>
        <h2 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance">
          {copy.nextStep.title}
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">{copy.nextStep.body}</p>
      </section>

      <TokenizationComparison />

      <section id="faq" className="scroll-mt-24 bg-[#f3f8fd] py-24">
        <div className="mx-auto max-w-6xl px-6">
          <p className="text-sm font-medium tracking-wide text-[#2f6aa8] uppercase">
            {copy.faq.eyebrow}
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight">{copy.faq.title}</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">{copy.faq.lead}</p>
          <div className="mt-10 grid gap-4">
            {copy.faq.items.map(({ question, answer }) => (
              <details key={question} className="group rounded-2xl border bg-white">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-6 font-medium [&::-webkit-details-marker]:hidden">
                  <span>{question}</span>
                  <ChevronDown
                    className="size-5 shrink-0 text-[#2f6aa8] transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="px-6 pb-6 text-sm leading-relaxed text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="rounded-3xl bg-[#0b2547] p-10 text-white">
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance">
            {copy.cta.title}
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/demo"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 bg-white px-5 text-[#0b2547] hover:bg-white/90",
              )}
            >
              {copy.cta.demoCta} <ArrowRight data-icon="inline-end" />
            </Link>
            <a
              href={REPO}
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 border-white/40 bg-white/10 px-5 text-white hover:bg-white/20 hover:text-white",
              )}
            >
              {copy.cta.codeCta}
            </a>
          </div>
        </div>
        <div id="aviso-legal" className="mt-10 max-w-3xl scroll-mt-24 space-y-2 text-xs text-muted-foreground">
          {copy.legal.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
