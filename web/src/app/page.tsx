import { ArrowRight, ExternalLink, LineChart, Lock, PauseCircle, ShieldCheck } from "lucide-react";
import { CloudShader } from "@/components/ui/cloud-shader";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SiteHeader } from "@/components/site-header";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { REPO, code } from "@/lib/links";
import { SplitBar } from "@/components/demo/split-bar";

type MetroStation = { x: number; y: number; label: string; dy: number };

// Three actor journeys drawn as metro lines that interchange at the escrow contract (500,220).
// Stations are today's product steps only — no future dates or launches are promised.
const LINES: {
  id: string;
  name: string;
  tagline: string;
  color: string;
  path: string;
  endLabel: string;
  endDy: number;
  stations: MetroStation[];
}[] = [
  {
    id: "inquilino",
    name: "Inquilino",
    tagline: "pagás, ahorrás, comprás",
    color: "#2f6aa8",
    path: "M84 84 H360 L500 220 L640 84 H916",
    endLabel: "Escritura",
    endDy: -22,
    stations: [
      { x: 150, y: 84, label: "Firmás el contrato", dy: 28 },
      { x: 280, y: 84, label: "Pagás tu cuota", dy: -18 },
      { x: 700, y: 84, label: "Juntás la meta", dy: 28 },
    ],
  },
  {
    id: "propietario",
    name: "Propietario",
    tagline: "financiás y cobrás",
    color: "#0e9f6e",
    path: "M84 220 H916",
    endLabel: "Cobrás el anticipo",
    endDy: 28,
    stations: [
      { x: 170, y: 220, label: "Financiás tu venta", dy: -18 },
      { x: 330, y: 220, label: "Recibís la renta", dy: 28 },
      { x: 690, y: 220, label: "Se junta el anticipo", dy: -18 },
    ],
  },
  {
    id: "fondo",
    name: "Fondo",
    tagline: "tu cuotaparte sigue al alquiler",
    color: "#7c5cf0",
    path: "M84 356 H360 L500 220 L640 356 H916",
    endLabel: "Sigue al alquiler cobrado",
    endDy: 28,
    stations: [
      { x: 150, y: 356, label: "Participás del fondo", dy: 28 },
      { x: 340, y: 356, label: "El fondo cobra", dy: 28 },
      { x: 680, y: 356, label: "Tu cuotaparte", dy: -18 },
    ],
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
        <div className="mt-10 overflow-x-auto rounded-3xl border bg-[#f3f8fd] p-4 sm:p-8">
          <svg
            viewBox="0 0 1000 440"
            className="w-full min-w-[760px]"
            role="img"
            aria-label="Mapa de recorridos: el inquilino paga su cuota y ahorra hasta la escritura, el propietario financia y cobra el anticipo, y el fondo cobra el alquiler. Los tres se cruzan en el contrato en escrow."
          >
            {LINES.map((line, i) => (
              <g key={line.id} id={line.id === "inquilino" ? "cuotas" : undefined} className="scroll-mt-24">
                <path
                  d={line.path}
                  fill="none"
                  stroke={line.color}
                  strokeWidth={10}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                <circle cx={48} cy={line.stations[0].y} r={17} fill="white" stroke={line.color} strokeWidth={3} />
                <text
                  x={48}
                  y={line.stations[0].y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={15}
                  fontWeight={700}
                  fill={line.color}
                >
                  {i + 1}
                </text>
                {line.stations.map((s) => (
                  <g key={s.label}>
                    <circle cx={s.x} cy={s.y} r={6.5} fill="white" stroke={line.color} strokeWidth={4} />
                    <text x={s.x} y={s.y + s.dy} textAnchor="middle" fontSize={15} fontWeight={600} fill="#0b2547">
                      {s.label}
                    </text>
                  </g>
                ))}
                <circle cx={916} cy={line.stations[0].y} r={8} fill="white" stroke={line.color} strokeWidth={5} />
                <text
                  x={916}
                  y={line.stations[0].y + line.endDy}
                  textAnchor="end"
                  fontSize={16}
                  fontWeight={600}
                  fill="#0b2547"
                >
                  {line.endLabel}
                </text>
              </g>
            ))}
            {/* Early-exit spur off the tenant's cuota station. */}
            <path
              d="M280 84 V148"
              fill="none"
              stroke="#2f6aa8"
              strokeWidth={5}
              strokeDasharray="1 11"
              strokeLinecap="round"
              opacity={0.6}
            />
            <circle cx={280} cy={156} r={6.5} fill="white" stroke="#2f6aa8" strokeWidth={4} />
            <text x={280} y={182} textAnchor="middle" fontSize={13.5} fill="#5b7a9e">
              o te vas antes: recuperás todo tu ahorro
            </text>
            <g id="escrow" className="scroll-mt-24">
              <circle cx={500} cy={220} r={13} fill="white" stroke="#0b2547" strokeWidth={5} />
              <circle cx={500} cy={220} r={4.5} fill="#0b2547" />
            </g>
          </svg>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Los tres recorridos se cruzan en el{" "}
            <strong className="font-semibold text-[#0b2547]">contrato en escrow</strong>: el ahorro queda bloqueado
            ahí y solo sale hacia la escritura o de vuelta a tu wallet, según las reglas.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-x-8 gap-y-3 text-sm">
            {LINES.map((line) => (
              <span key={line.id} className="inline-flex items-center gap-2">
                <span aria-hidden className="h-2.5 w-8 rounded-full" style={{ backgroundColor: line.color }} />
                <span>
                  <strong className="font-semibold">{line.name}</strong> · {line.tagline}
                </span>
              </span>
            ))}
          </div>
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
