import { ArrowRight, KeyRound, LineChart, ShieldCheck } from "lucide-react";
import { CloudShader } from "@/components/ui/cloud-shader";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SiteHeader } from "@/components/site-header";
import Image from "next/image";
import Link from "next/link";
import MagnetLines from "@/components/ui/magnet-lines";

const PILLARS = [
  {
    id: "cuotas",
    icon: KeyRound,
    title: "Cada cuota suma",
    body: "Una parte de tu pago es alquiler y otra queda registrada como participación a tu nombre.",
  },
  {
    id: "escrow",
    icon: ShieldCheck,
    title: "Tus ahorros, en escrow",
    body: "La parte de participación queda bloqueada en un contrato en Cardano, no en manos del propietario.",
  },
  {
    id: "progreso",
    icon: LineChart,
    title: "Progreso verificable",
    body: "Ves en todo momento cuánto llevás acumulado y cuánto falta para la meta acordada.",
  },
];

export default function Home() {
  return (
    <main className="flex-1">
      <SiteHeader />
      <section className="relative isolate flex min-h-svh items-center overflow-hidden bg-[#8cbfe8]">
        <CloudShader
          className="absolute inset-0 -z-10 min-h-0"
          skyTopColor="#2f6aa8"
        />
        {/* Soft veil so copy stays legible over bright clouds */}
        <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-[#0b2547]/55 via-[#0b2547]/20 to-transparent" />

        <div className="mx-auto w-full max-w-6xl px-6 py-24">
          <p className="mb-6 inline-flex rounded-full border border-white/30 bg-white/15 px-3 py-1 text-xs font-medium tracking-wide text-white uppercase backdrop-blur">
            Alquiler con opción a compra · Argentina
          </p>
          <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-balance text-white sm:text-7xl">
            Tu alquiler, el primer ladrillo de tu casa.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-pretty text-white/85">
            Aire convierte parte de cada cuota en participación sobre la
            vivienda donde vivís. Sin crédito hipotecario y sin juntar el
            anticipo de una sola vez.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <a
              href="#como-funciona"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 bg-white px-5 text-[#0b2547] hover:bg-white/90",
              )}
            >
              Quiero sumarme <ArrowRight data-icon="inline-end" />
            </a>
            <a
              href="#como-funciona"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 border-white/40 bg-white/10 px-5 text-white backdrop-blur hover:bg-white/20 hover:text-white",
              )}
            >
              Cómo funciona
            </a>
            <a
              href="/demo"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 border-white/40 bg-white/10 px-5 text-white backdrop-blur hover:bg-white/20 hover:text-white",
              )}
            >
              Ver la demo
            </a>
          </div>
        </div>
      </section>

      <section id="como-funciona" className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="text-3xl font-semibold tracking-tight">Cómo funciona</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PILLARS.map(({ id, icon: Icon, title, body }) => (
            <article key={id} id={id} className="scroll-mt-24 rounded-2xl border p-6">
              <Icon className="size-6 text-[#2f6aa8]" aria-hidden="true" />
              <h3 className="mt-4 font-medium">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
        <p
          id="aviso-legal"
          className="mt-10 max-w-3xl scroll-mt-24 text-xs text-muted-foreground"
        >
          La participación representa un derecho económico registrado frente a
          un fideicomiso, no la titularidad directa del inmueble. No se
          garantizan rendimientos ni plazos de adjudicación.
        </p>
      </section>

      <footer className="relative isolate h-[420px] overflow-hidden bg-[#0b2547] text-white">
        <MagnetLines
          className="absolute inset-0 -z-10"
          lineColor="#8cbfe8"
          accentColor="#ffffff"
          spacing={26}
          lineWidth={2}
          lineHeight={15}
          mode="orbit"
          shape="line"
          radius={160}
          fade={0.65}
          edgeFade={0.5}
          tiltX={55}
        />
        <div className="pointer-events-none mx-auto flex h-full max-w-6xl flex-col justify-between px-6 py-12">
          <Link
            href="/"
            className="pointer-events-auto flex w-fit items-center gap-2 text-lg font-semibold tracking-tight"
          >
            <Image src="/aire-mark.png" alt="" width={28} height={28} />
            Aire
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-4 text-sm text-white/70">
            <p>Alquiler con camino a la propiedad, sobre Cardano.</p>
            <p>© 2026 Aire</p>
          </div>
        </div>
      </footer>
    </main>
  );
}
