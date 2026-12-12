import {
  ArrowRight,
  DoorOpen,
  ExternalLink,
  KeyRound,
  Landmark,
  LineChart,
  Lock,
  PauseCircle,
  ShieldCheck,
} from "lucide-react";
import { CloudShader } from "@/components/ui/cloud-shader";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SiteHeader } from "@/components/site-header";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { REPO, code } from "@/lib/links";
import { SplitBar } from "@/components/demo/split-bar";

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

const OUTCOMES = [
  {
    icon: Landmark,
    title: "Llegás a la meta",
    body: "El contrato se completa: tu ahorro va al propietario como anticipo y se firma la escritura. Tus tokens de participación quedan como registro de lo que pagaste.",
  },
  {
    icon: DoorOpen,
    title: "Te vas antes",
    body: "Salís cuando quieras: el contrato te devuelve todo tu ahorro a tu wallet. Nadie más puede firmar esa salida.",
  },
];

const GUARANTEES = [
  {
    icon: Lock,
    title: "Destinos fijos",
    body: "Al completar, el ahorro solo puede ir al propietario. Al salir, solo a vos. Lo exige el contrato, no una promesa.",
  },
  {
    icon: PauseCircle,
    title: "La pausa no te encierra",
    body: "El operador puede pausar los pagos ante un problema, pero nunca tu salida: tu ahorro siempre se puede retirar.",
  },
  {
    icon: ShieldCheck,
    title: "Términos inmutables",
    body: "Cuota, porcentaje de ahorro, meta, propietario y residente quedan fijos al abrir el contrato. Cada pago solo avanza el contador.",
  },
  {
    icon: LineChart,
    title: "En dólares digitales",
    body: "Las cuotas se pagan en una stablecoin (tUSDM en preprod), así tu ahorro no se licúa con la inflación.",
  },
];

export default function Home() {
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

      <section id="problema" className="mx-auto max-w-6xl scroll-mt-24 px-6 pt-24">
        <p className="text-sm font-medium tracking-wide text-[#2f6aa8] uppercase">El problema</p>
        <p className="mt-4 max-w-3xl text-2xl font-medium tracking-tight text-balance sm:text-3xl">
          &ldquo;La mayoría de las ventas no se concretan porque falta poca
          plata.&rdquo; Hay propietarios que quieren vender y ofrecen financiar
          ellos mismos, pero no cierran: al comprador le falta un 10–20% y
          ninguno de los dos confía en el otro.
        </p>
        <Link
          href="/validacion"
          className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-[#2f6aa8] hover:underline"
        >
          Ver lo que encontramos en el mercado <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </section>

      <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-24 px-6 py-24">
        <h2 className="text-3xl font-semibold tracking-tight">Cómo funciona</h2>
        <div className="mt-8 max-w-xl rounded-2xl border p-6">
          <p className="font-medium">Una cuota de 10 tUSDM, dos destinos</p>
          <SplitBar rent={7_500_000n} share={2_500_000n} pulse={0} />
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PILLARS.map(({ id, icon: Icon, title, body }) => (
            <article key={id} id={id} className="scroll-mt-24 rounded-2xl border p-6">
              <Icon className="size-6 text-[#2f6aa8]" aria-hidden="true" />
              <h3 className="mt-4 font-medium">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {OUTCOMES.map(({ icon: Icon, title, body }) => (
            <article key={title} className="rounded-2xl bg-[#0b2547] p-6 text-white">
              <Icon className="size-6 text-[#8cbfe8]" aria-hidden="true" />
              <h3 className="mt-4 font-medium">{title}</h3>
              <p className="mt-2 text-sm text-white/75">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="garantias" className="scroll-mt-24 bg-[#f3f8fd] py-24">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-3xl font-semibold tracking-tight">Lo que garantiza el contrato</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Estas reglas no dependen de confiar en nosotros: las hace cumplir
            un validador en Cardano, con 39 tests que fallan si alguna se rompe.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {GUARANTEES.map(({ icon: Icon, title, body }) => (
              <article key={title} className="rounded-2xl border bg-white p-6">
                <Icon className="size-6 text-[#2f6aa8]" aria-hidden="true" />
                <h3 className="mt-4 font-medium">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
          <a
            href={code("on-chain/validators/lease.ak")}
            className="mt-8 inline-flex items-center gap-1 text-sm font-medium text-[#2f6aa8] hover:underline"
          >
            Leer el contrato <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section id="modelo" className="scroll-mt-24 bg-[#f3f8fd] py-24">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Para propietarios</h2>
            <p className="mt-3 text-muted-foreground">
              Querés vender y financiar, pero el comprador desconfía de un
              dueño directo y vos no tenés cómo cobrar en cuotas con respaldo.
              Aire es el tercero neutral: cobrás la renta todos los meses y el
              anticipo se junta en un escrow que ninguna de las dos partes
              puede tocar.
            </p>
          </div>
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Cómo gana Aire</h2>
            <p className="mt-3 text-muted-foreground">
              Un fee sobre cada cuota y un fee de cierre al completar, por
              originar el contrato, evaluar al residente y gestionar la
              escritura. Los montos los estamos validando en entrevistas.
            </p>
          </div>
        </div>
      </section>

      <section id="proximo-paso" className="mx-auto max-w-6xl scroll-mt-24 px-6 pt-24">
        <p className="text-sm font-medium tracking-wide text-[#2f6aa8] uppercase">Próximo paso · en diseño</p>
        <h2 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-balance">
          Del escrow al crédito: que el propietario cobre hoy.
        </h2>
        <p className="mt-3 max-w-3xl text-muted-foreground">
          Los propietarios que financian ya generan un crédito: el saldo en
          cuotas en dólares, con hipoteca en primer grado. El siguiente paso es
          registrar ese crédito en Cardano para que inversores lo compren: el
          propietario recibe liquidez hoy, el comprador accede a la
          financiación y el inversor cobra las cuotas con la hipoteca como
          garantía. Aire no presta plata propia: origina, verifica y gestiona
          la cobranza.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="rounded-3xl bg-[#0b2547] p-10 text-white">
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance">
            Mirá una cuota pagarse en vivo, desde una wallet.
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/demo"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-11 bg-white px-5 text-[#0b2547] hover:bg-white/90",
              )}
            >
              Ver la demo <ArrowRight data-icon="inline-end" />
            </Link>
            <a
              href={REPO}
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-11 border-white/40 bg-white/10 px-5 text-white hover:bg-white/20 hover:text-white",
              )}
            >
              Ver el código
            </a>
          </div>
        </div>
        <div id="aviso-legal" className="mt-10 max-w-3xl scroll-mt-24 space-y-2 text-xs text-muted-foreground">
          <p>
            La participación representa un derecho económico registrado frente
            a un fideicomiso, no la titularidad directa del inmueble. No se
            garantizan rendimientos ni plazos de adjudicación.
          </p>
          <p>
            La escritura y el valor de la propiedad se gestionan fuera de la
            cadena. El contrato no maneja mora ni desalojo. Prototipo en
            Cardano preprod: no usa dinero real.
          </p>
          <p>
            El crédito tokenizado todavía no está construido. Ofrecerlo al
            público requiere una estructura regulada por la CNV.
          </p>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
