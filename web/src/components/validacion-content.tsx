"use client";

import { Quote } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FunnelChart } from "@/components/ui/funnel-chart";
import { useLocale, type Locale } from "@/lib/locale";

type ValidacionCopy = {
  heroTitle: string;
  heroLead: string;
  listingsTitle: string;
  market: { value: string; label: string }[];
  funnelTitle: string;
  funnelLead: string;
  funnel: { label: string; value: number }[];
  patternTitle: string;
  patterns: { title: string; detail: string }[];
  patternSummary: string;
  quotesTitle: string;
  interviews: { who: string; context: string; quotes: string[] }[];
  unvalidatedTitle: string;
  unvalidatedBody: string;
  footnote: string;
};

const COPY: Record<Locale, ValidacionCopy> = {
  es: {
    heroTitle: "Por qué existe Aire",
    heroLead:
      "Antes de escribir el contrato salimos a hablar con el mercado. Esto es lo que encontramos. Son señales tempranas, no un estudio estadístico.",
    listingsTitle: "Lo que muestran los avisos",
    market: [
      { value: "30", label: "avisos de dueño directo relevados en AMBA" },
      { value: "13", label: "ofrecen financiar ellos mismos" },
      { value: "12", label: "aceptan permuta como parte de pago" },
      { value: "USD 115k", label: "precio mediano de esos avisos" },
    ],
    funnelTitle: "Del aviso a la entrevista",
    funnelLead:
      "Contactamos por WhatsApp a propietarios que publican financiación propia, sin venderles nada: solo para entender su experiencia.",
    funnel: [
      { label: "Avisos relevados", value: 30 },
      { label: "Contactados", value: 7 },
      { label: "Respondieron", value: 4 },
      { label: "Entrevistas", value: 3 },
    ],
    patternTitle: "El patrón",
    patterns: [
      {
        title: "Quieren financiar, pero no cierran",
        detail:
          "Los tres propietarios entrevistados ofrecen financiar y reciben consultas. Ninguno concretó la venta.",
      },
      {
        title: "Al comprador le falta poco",
        detail:
          "El hueco que mencionan es un 10–20% del precio más los gastos de escritura, no el valor completo.",
      },
      {
        title: "Falta un tercero que dé confianza",
        detail:
          "Un propietario no tiene formato legal para cobrar en cuotas; otro dice que los compradores temen ser estafados por un dueño directo.",
      },
    ],
    patternSummary:
      "La voluntad de financiar existe. Lo que falta es una estructura que ambas partes puedan verificar, donde el ahorro del comprador quede protegido hasta escriturar. Eso es lo que construye Aire.",
    quotesTitle: "En sus palabras",
    interviews: [
      {
        who: "Propietario A",
        context: "GBA Oeste · alquiler con opción a compra",
        quotes: [
          "La mayoría de las ventas no se concretan porque falta poca plata.",
          "El problema es dar el formato al boleto.",
        ],
      },
      {
        who: "Propietario B",
        context: "CABA · financiación propia con hipoteca",
        quotes: [
          "Dar una alternativa más a aquel que no puede o no califique en un banco.",
          "La gente se piensa que van a ser estafadas.",
        ],
      },
      {
        who: "Propietario C",
        context: "CABA · financiación propia en cuotas en dólares",
        quotes: ["Por el momento consultan pero no avanzan."],
      },
    ],
    unvalidatedTitle: "Lo que todavía no validamos",
    unvalidatedBody:
      "Hasta ahora escuchamos solo a propietarios. El próximo paso es entrevistar compradores e inquilinos para confirmar el otro lado: cuánto les falta y si ahorrarían en un esquema así.",
    footnote:
      "Datos agregados y anonimizados. No publicamos nombres, contactos ni enlaces a los avisos. Las citas se transcribieron de entrevistas por llamada, audio y chat.",
  },
  en: {
    heroTitle: "Why Aire exists",
    heroLead:
      "Before writing a single line of smart-contract code, we went out and spoke with the market. Here is what we found. These are early signals, not a statistical study.",
    listingsTitle: "What listings show",
    market: [
      { value: "30", label: "direct-owner listings surveyed in Greater Buenos Aires" },
      { value: "13", label: "offer seller financing themselves" },
      { value: "12", label: "accept a trade-in as partial payment" },
      { value: "USD 115k", label: "median asking price of those listings" },
    ],
    funnelTitle: "From listing to interview",
    funnelLead:
      "We reached out via WhatsApp to owners advertising seller financing, without pitching anything — purely to learn from their experience.",
    funnel: [
      { label: "Listings surveyed", value: 30 },
      { label: "Contacted", value: 7 },
      { label: "Replied", value: 4 },
      { label: "Interviews", value: 3 },
    ],
    patternTitle: "The pattern",
    patterns: [
      {
        title: "They want to finance, yet deals stall",
        detail:
          "All three interviewed owners offer financing and get inquiries. None closed a sale.",
      },
      {
        title: "Buyers aren't far off",
        detail:
          "The gap they describe is 10–20% of the price plus deed fees, not the full purchase amount.",
      },
      {
        title: "A trusted third party is missing",
        detail:
          "One owner lacks a legal template to collect installments; another notes buyers worry about getting scammed in a direct private deal.",
      },
    ],
    patternSummary:
      "The willingness to finance is already there. What's missing is a structure both parties can verify, where the buyer's savings stay protected until closing. That's what Aire builds.",
    quotesTitle: "In their own words",
    interviews: [
      {
        who: "Owner A",
        context: "West GBA · rent-to-own",
        quotes: [
          "Most sales fall through because only a small amount of money is missing.",
          "The hard part is giving proper format to the agreement.",
        ],
      },
      {
        who: "Owner B",
        context: "Buenos Aires (CABA) · seller financing with mortgage",
        quotes: [
          "Give another option to people who can't or won't qualify at a bank.",
          "People think they're going to get scammed.",
        ],
      },
      {
        who: "Owner C",
        context: "Buenos Aires (CABA) · seller financing in USD installments",
        quotes: ["Right now people inquire, but deals don't move forward."],
      },
    ],
    unvalidatedTitle: "What we haven't validated yet",
    unvalidatedBody:
      "So far we have only interviewed property owners. Next is speaking with buyers and tenants to validate the other side: how much they are short and whether they would save in this structure.",
    footnote:
      "Aggregated and anonymized data. We do not publish names, contacts, or listing URLs. Quotes were transcribed from call, voice-note, and chat interviews.",
  },
};

export function ValidacionContent() {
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
        <h2 className="text-2xl font-semibold tracking-tight">{c.listingsTitle}</h2>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.market.map(({ value, label }) => (
            <div key={label} className="rounded-2xl border p-6">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-2 text-3xl font-semibold text-[#0b2547]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16">
        <h2 className="text-2xl font-semibold tracking-tight">{c.funnelTitle}</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">{c.funnelLead}</p>
        <div className="mx-auto mt-10 max-w-3xl">
          <FunnelChart
            data={c.funnel}
            color="#2f6aa8"
            layers={3}
            labelLayout="grouped"
            labelAlign="center"
            labelOrientation="vertical"
          />
        </div>
        <p className="sr-only">
          {c.funnel.map(({ label, value }) => `${label}: ${value}`).join(", ")}
        </p>
      </section>

      <section className="bg-muted/50 py-16">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-semibold tracking-tight">{c.patternTitle}</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {c.patterns.map(({ title, detail }) => (
              <div key={title} className="rounded-2xl border bg-background p-6">
                <p className="font-medium">{title}</p>
                <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-lg">{c.patternSummary}</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-2xl font-semibold tracking-tight">{c.quotesTitle}</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {c.interviews.map(({ who, context, quotes }) => (
            <figure key={who} className="rounded-2xl border p-6">
              <Quote className="size-5 text-[#2f6aa8]" aria-hidden="true" />
              {quotes.map((q) => (
                <blockquote key={q} className="mt-3 text-sm">
                  “{q}”
                </blockquote>
              ))}
              <figcaption className="mt-4 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{who}</span> · {context}
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-12 rounded-2xl border border-dashed p-6">
          <p className="font-medium">{c.unvalidatedTitle}</p>
          <p className="mt-2 text-sm text-muted-foreground">{c.unvalidatedBody}</p>
        </div>

        <p className="mt-8 text-xs text-muted-foreground">{c.footnote}</p>
      </section>
      <SiteFooter />
    </main>
  );
}
