import { Quote } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { FunnelChart } from "@/components/ui/funnel-chart";

export const metadata = { title: "Por qué existe Aire · Aire" };

// Aggregates only. Names, phone numbers and listing URLs never leave the
// founder's machine; owners are identified by zone, not neighborhood.
const MARKET = [
  { value: "30", label: "avisos de dueño directo relevados en AMBA" },
  { value: "13", label: "ofrecen financiar ellos mismos" },
  { value: "12", label: "aceptan permuta como parte de pago" },
  { value: "USD 115k", label: "precio mediano de esos avisos" },
];

const FUNNEL = [
  { label: "Avisos relevados", value: 30 },
  { label: "Contactados", value: 7 },
  { label: "Respondieron", value: 4 },
  { label: "Entrevistas", value: 3 },
];

const PATTERNS = [
  {
    title: "Quieren financiar, pero no cierran",
    detail: "Los tres propietarios entrevistados ofrecen financiar y reciben consultas. Ninguno concretó la venta.",
  },
  {
    title: "Al comprador le falta poco",
    detail: "El hueco que mencionan es un 10–20% del precio más los gastos de escritura, no el valor completo.",
  },
  {
    title: "Falta un tercero que dé confianza",
    detail: "Un propietario no tiene formato legal para cobrar en cuotas; otro dice que los compradores temen ser estafados por un dueño directo.",
  },
];

const INTERVIEWS = [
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
];

export default function ValidacionPage() {
  return (
    <main className="flex-1">
      <SiteHeader />
      <section className="bg-[#0b2547] pt-32 pb-16 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <h1 className="text-4xl font-semibold tracking-tight">Por qué existe Aire</h1>
          <p className="mt-3 max-w-2xl text-white/75">
            Antes de escribir el contrato salimos a hablar con el mercado. Esto es lo que
            encontramos. Son señales tempranas, no un estudio estadístico.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-2xl font-semibold tracking-tight">Lo que muestran los avisos</h2>
        <dl className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {MARKET.map(({ value, label }) => (
            <div key={label} className="rounded-2xl border p-6">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="mt-2 text-3xl font-semibold text-[#0b2547]">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16">
        <h2 className="text-2xl font-semibold tracking-tight">Del aviso a la entrevista</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Contactamos por WhatsApp a propietarios que publican financiación propia, sin
          venderles nada: solo para entender su experiencia.
        </p>
        <div className="mx-auto mt-10 max-w-3xl">
          <FunnelChart
            data={FUNNEL}
            color="#2f6aa8"
            layers={3}
            labelLayout="grouped"
            labelAlign="center"
            labelOrientation="vertical"
          />
        </div>
        <p className="sr-only">
          {FUNNEL.map(({ label, value }) => `${label}: ${value}`).join(", ")}
        </p>
      </section>

      <section className="bg-muted/50 py-16">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-semibold tracking-tight">El patrón</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {PATTERNS.map(({ title, detail }) => (
              <div key={title} className="rounded-2xl border bg-background p-6">
                <p className="font-medium">{title}</p>
                <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-lg">
            La voluntad de financiar existe. Lo que falta es una estructura que ambas partes
            puedan verificar, donde el ahorro del comprador quede protegido hasta escriturar.
            Eso es lo que construye Aire.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-2xl font-semibold tracking-tight">En sus palabras</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {INTERVIEWS.map(({ who, context, quotes }) => (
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
          <p className="font-medium">Lo que todavía no validamos</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Hasta ahora escuchamos solo a propietarios. El próximo paso es entrevistar
            compradores e inquilinos para confirmar el otro lado: cuánto les falta y si
            ahorrarían en un esquema así.
          </p>
        </div>

        <p className="mt-8 text-xs text-muted-foreground">
          Datos agregados y anonimizados. No publicamos nombres, contactos ni enlaces a los
          avisos. Las citas se transcribieron de entrevistas por llamada, audio y chat.
        </p>
      </section>
      <SiteFooter />
    </main>
  );
}
