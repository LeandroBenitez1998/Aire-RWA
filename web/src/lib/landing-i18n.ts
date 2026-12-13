import type { InkOrbitFeaturesProps } from "@/components/ui/ink-orbit-features";
import { REPO, code } from "@/lib/links";

export type Locale = "es" | "en";

export type NavItem = { title: string; description: string; href: string };

export type ComparisonRow = {
  dimension: string;
  house: string;
  credit: string;
};

export type TradeoffColumn = {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  highlighted: boolean;
  pros: string[];
  cons: string[];
};

export type LandingCopy = {
  header: {
    productTrigger: string;
    residentsGroup: string;
    transparencyGroup: string;
    mobileMenuGroup: string;
    residents: NavItem[];
    transparency: NavItem[];
    howItWorks: string;
    whyExists: string;
    whyExistsMobile: string;
    cta: string;
  };
  hero: {
    badge: string;
    title: string;
    lead: string;
    primaryCta: string;
    howItWorksCta: string;
    demoCta: string;
  };
  problem: {
    eyebrow: string;
    body: string;
    link: string;
  };
  howItWorks: Omit<InkOrbitFeaturesProps, "theme" | "brand" | "className" | "style">;
  guarantees: {
    title: string;
    lead: string;
    items: { title: string; body: string }[];
    link: string;
  };
  model: {
    ownersTitle: string;
    ownersBody: string;
    revenueTitle: string;
    revenueBody: string;
  };
  nextStep: {
    eyebrow: string;
    title: string;
    body: string;
  };
  comparison: {
    eyebrow: string;
    title: string;
    lead: string;
    caption: string;
    dimensionHeader: string;
    houseHeader: string;
    creditHeader: string;
    aireBadge: string;
    mobileCreditLabel: string;
    prosLabel: string;
    consLabel: string;
    rows: ComparisonRow[];
    tradeoffs: TradeoffColumn[];
    footnote: string;
  };
  cta: {
    title: string;
    demoCta: string;
    codeCta: string;
  };
  legal: string[];
  footer: {
    navAriaLabel: string;
    groups: {
      title: string;
      links: { label: string; href: string }[];
    }[];
    tagline: string;
  };
};

export const LANDING_COPY: Record<Locale, LandingCopy> = {
  es: {
    header: {
      productTrigger: "Producto",
      residentsGroup: "Residentes",
      transparencyGroup: "Transparencia",
      mobileMenuGroup: "Menú",
      residents: [
        {
          title: "Cada cuota suma",
          description: "Parte alquiler, parte participación a tu nombre.",
          href: "/#cuotas",
        },
        {
          title: "Tus ahorros, en escrow",
          description: "Bloqueados en un contrato en Cardano.",
          href: "/#escrow",
        },
      ],
      transparency: [
        {
          title: "Lo que garantiza el contrato",
          description: "Reglas que hace cumplir el validador.",
          href: "/#garantias",
        },
        {
          title: "Verificalo en la cadena",
          description: "Transacciones reales en Cardano preprod.",
          href: "/pruebas",
        },
        {
          title: "Aviso legal",
          description: "Qué representa la participación y qué no.",
          href: "/#aviso-legal",
        },
      ],
      howItWorks: "Cómo funciona",
      whyExists: "Por qué existe",
      whyExistsMobile: "Por qué existe Aire",
      cta: "Quiero sumarme",
    },
    hero: {
      badge: "Alquiler con opción a compra · Argentina",
      title: "Tu alquiler, el primer ladrillo de tu casa.",
      lead: "Aire convierte parte de cada cuota en participación sobre la vivienda donde vivís. Sin crédito hipotecario y sin juntar el anticipo de una sola vez.",
      primaryCta: "Quiero sumarme",
      howItWorksCta: "Cómo funciona",
      demoCta: "Ver la demo",
    },
    problem: {
      eyebrow: "El problema",
      body: "“La mayoría de las ventas no se concretan porque falta poca plata.” Hay propietarios que quieren vender y ofrecen financiar ellos mismos, pero no cierran: al comprador le falta un 10–20% y ninguno de los dos confía en el otro.",
      link: "Ver lo que encontramos en el mercado",
    },
    howItWorks: {
      tag: "Cómo funciona",
      title: "Cada cuota *trabaja*\nen dos direcciones",
      collaboration: {
        id: "cuotas",
        title: "Una cuota, dos destinos",
        description:
          "Cada pago en dólares digitales (tUSDM) se divide solo en Cardano: el 75% es alquiler para el propietario o el fondo, y el 25% queda bloqueado como tu ahorro.",
        actors: [
          { name: "Inquilino · paga cuota", active: true },
          { name: "Propietario · cobra renta", active: true },
          { name: "Inversor · suma al fondo", active: true },
          { name: "Escribano · escritura", active: true },
          { name: "Operador · sin custodia", active: false },
        ],
        diagramLabel: "Cada cuota pasa por el validador de Aire hacia la renta y el ahorro en escrow",
      },
      reports: {
        id: "escrow",
        title: "Recibo on-chain en escrow",
        description:
          "El contrato emite tus tokens de participación 1:1 con lo ahorrado. Nadie puede tocar esa plata: al llegar a la meta va al anticipo; si salís antes, vuelve entera a tu wallet.",
        sheetPrefix: "CUOTA",
        startCount: 12,
      },
      integrations: {
        title: "Tres partes, un mismo contrato",
        description:
          "Inquilino, propietario y fondo operan sobre las mismas reglas en Cardano, sin depender de confiar entre sí ni de un intermediario que custodie fondos.",
        tools: ["Escrow", "Fondo", "tUSDM", "Escritura"],
        activePrefix: "activo · ",
        idleLabel: "4 piezas conectadas",
      },
      insights: {
        title: "Progreso verificable hasta la escritura",
        description:
          "Cada cuota pagada suma participación on-chain hacia la meta del anticipo y construye historial crediticio real para la fase de financiación.",
        values: [8, 16, 25, 33, 42, 50, 58, 67, 75, 83, 92, 100],
        forecastFrom: 7,
        thresholdLabel: "PROYECCIÓN",
        actualPrefix: "cuota ",
        forecastPrefix: "proy. ",
        unit: "%",
      },
    },
    guarantees: {
      title: "Lo que garantiza el contrato",
      lead: "Estas reglas no dependen de confiar en nosotros: las hace cumplir un validador en Cardano, con 39 tests que fallan si alguna se rompe.",
      items: [
        {
          title: "Destinos fijos",
          body: "Al completar, el ahorro solo puede ir al propietario. Al salir, solo a vos. Lo exige el contrato, no una promesa.",
        },
        {
          title: "La pausa no te encierra",
          body: "El operador puede pausar los pagos ante un problema, pero nunca tu salida: tu ahorro siempre se puede retirar.",
        },
        {
          title: "Términos inmutables",
          body: "Cuota, porcentaje de ahorro, meta, propietario y residente quedan fijos al abrir el contrato. Cada pago solo avanza el contador.",
        },
        {
          title: "En dólares digitales",
          body: "Las cuotas se pagan en una stablecoin (tUSDM en preprod), así tu ahorro no se licúa con la inflación.",
        },
      ],
      link: "Leer el contrato",
    },
    model: {
      ownersTitle: "Para propietarios",
      ownersBody:
        "Querés vender y financiar, pero el comprador desconfía de un dueño directo y vos no tenés cómo cobrar en cuotas con respaldo. Aire es el tercero neutral: cobrás la renta todos los meses y el anticipo se junta en un escrow que ninguna de las dos partes puede tocar.",
      revenueTitle: "Cómo gana Aire",
      revenueBody:
        "Un fee sobre cada cuota y un fee de cierre al completar, por originar el contrato, evaluar al residente y gestionar la escritura. Los montos los estamos validando en entrevistas.",
    },
    nextStep: {
      eyebrow: "Próximo paso · en diseño",
      title: "Del escrow al crédito: que el propietario cobre hoy.",
      body: "Los propietarios que financian ya generan un crédito: el saldo en cuotas en dólares, con hipoteca en primer grado. El siguiente paso es registrar ese crédito en Cardano para que inversores lo compren: el propietario recibe liquidez hoy, el comprador accede a la financiación y el inversor cobra las cuotas con la hipoteca como garantía. Aire no presta plata propia: origina, verifica y gestiona la cobranza.",
    },
    comparison: {
      eyebrow: "Por qué el crédito y no la casa",
      title: "Tokenizar la casa vs. tokenizar el crédito",
      lead: "La mayoría de los proyectos RWA intentan fraccionar el inmueble. En Aire elegimos tokenizar el contrato y el flujo de cuotas: acá están las diferencias concretas, con sus pros y contras.",
      caption: "Comparativa entre tokenizar una casa y tokenizar el crédito en Aire",
      dimensionHeader: "Dimensión",
      houseHeader: "Tokenizar una casa",
      creditHeader: "Tokenizar el crédito",
      aireBadge: "Aire",
      mobileCreditLabel: "Tokenizar el crédito · Aire",
      prosLabel: "Pros",
      consLabel: "Contras",
      rows: [
        {
          dimension: "Qué representa el token",
          house:
            "Fracción económica de un inmueble vía fideicomiso o sociedad; el título no cambia en el Registro de la Propiedad con cada transferencia.",
          credit:
            "Un derecho sobre un flujo de pagos contractual (cuotas del alquiler con opción a compra o saldo financiado con hipoteca en primer grado).",
        },
        {
          dimension: "Gobernanza del inmueble",
          house:
            "Cientos de copropietarios sin voto práctico: arreglos, expensas o la venta dependen de asambleas o de un administrador centralizado.",
          credit:
            "Un único titular o fideicomiso y un residente con incentivo directo de cuidar la casa porque ahorra para escriturarla.",
        },
        {
          dimension: "Liquidez y salida",
          house:
            "Salir exige encontrar otro comprador en un mercado secundario ilíquido o esperar a que se venda toda la propiedad.",
          credit:
            "Flujo de caja mensual con cada cuota pagada. En el escrow de Aire, además, el inquilino puede salir y recuperar su ahorro sin terceros.",
        },
        {
          dimension: "Origen del rendimiento",
          house:
            "Depende de la apreciación del m² (difícil de tasar on-chain) y del alquiler neto tras vacancia y mantenimiento.",
          credit:
            "Cuotas pactadas en dólares digitales (tUSDM) con monto y plazo claros: renta mensual verificable, sin depender de tasaciones subjetivas.",
        },
        {
          dimension: "Encaje legal en Argentina",
          house:
            "Choca con el Registro de la Propiedad: la escritura pública no se fracciona on-chain y cada vivienda exige una estructura societaria o fiduciaria pesada.",
          credit:
            "La cesión de créditos, derechos de cobro y fideicomisos financieros ya existe en el Código Civil y Comercial; la escritura sigue ante escribano.",
        },
        {
          dimension: "Qué aporta blockchain",
          house:
            "Suele funcionar solo como un recibo digital sobre una operación que permanece casi entera fuera de la cadena.",
          credit:
            "El validador en Cardano ejecuta el escrow, separa cada cuota en renta y ahorro y construye historial crediticio auditable.",
        },
      ],
      tradeoffs: [
        {
          id: "casa",
          badge: "RWA inmobiliario tradicional",
          title: "Tokenizar una casa",
          subtitle: "Propiedad fraccionada sobre un inmueble",
          highlighted: false,
          pros: [
            "Permite exponerse a la apreciación del m² con tickets bajos.",
            "Narrativa intuitiva para el inversor minorista (“tengo una fracción de un departamento”).",
            "Diversificación pasiva entre varios inmuebles sin gestionar escrituras.",
          ],
          cons: [
            "El dominio real nunca vive on-chain: exige sociedad o fideicomiso por propiedad y no reemplaza la escritura.",
            "Gobernanza trabada para aprobar gastos, reparaciones, desalojos o el momento de vender.",
            "Liquidez atada a mercados secundarios poco profundos o a la venta total del inmueble.",
            "Valuación opaca que depende de tasaciones off-chain no verificables en la cadena.",
          ],
        },
        {
          id: "credito",
          badge: "Enfoque Aire",
          title: "Tokenizar el crédito",
          subtitle: "Flujo de cuotas y derecho de cobro con garantía real",
          highlighted: true,
          pros: [
            "Ataca un cuello de botella real: destraba ventas donde falta el 10–20% y el vendedor necesita liquidez hoy.",
            "Flujo predecible en dólares digitales: renta mensual medible y, en fase de crédito, garantía hipotecaria en primer grado.",
            "Incentivos alineados: quien habita la casa está comprándola, reduce la vacancia y cuida el activo.",
            "Uso genuino de Cardano: escrow sin custodia, reparto automático por cuota e historial crediticio verificable.",
          ],
          cons: [
            "Riesgo de mora: la restitución del inmueble o la ejecución hipotecaria en Argentina es off-chain y lenta.",
            "Ofrecer créditos tokenizados al público exige una estructura financiera regulada por la CNV.",
            "Sin upside por valorización del m²: el inversor cobra la renta o tasa del crédito, no la suba del inmueble.",
            "La escritura pública y la verificación inicial siguen dependiendo de escribano y controles fuera de la cadena.",
          ],
        },
      ],
      footnote:
        "Hoy en Cardano preprod funciona el alquiler con opción a compra (escrow y fondo). El crédito hipotecario tokenizado está en diseño y su oferta pública requiere encuadre regulatorio ante la CNV.",
    },
    cta: {
      title: "Mirá una cuota pagarse en vivo, desde una wallet.",
      demoCta: "Ver la demo",
      codeCta: "Ver el código",
    },
    legal: [
      "La participación representa un derecho económico registrado frente a un fideicomiso, no la titularidad directa del inmueble. No se garantizan rendimientos ni plazos de adjudicación.",
      "La escritura y el valor de la propiedad se gestionan fuera de la cadena. El contrato no maneja mora ni desalojo. Prototipo en Cardano preprod: no usa dinero real.",
      "El crédito tokenizado todavía no está construido. Ofrecerlo al público requiere una estructura regulada por la CNV.",
    ],
    footer: {
      navAriaLabel: "Pie de página",
      groups: [
        {
          title: "Producto",
          links: [
            { label: "Cómo funciona", href: "/#como-funciona" },
            { label: "Garantías", href: "/#garantias" },
            { label: "Demo en preprod", href: "/demo" },
          ],
        },
        {
          title: "Código",
          links: [
            { label: "Repositorio", href: REPO },
            { label: "Contrato (Aiken)", href: code("on-chain/validators/lease.ak") },
            { label: "Especificación", href: code("spec/rent-to-own.md") },
          ],
        },
        {
          title: "Evidencia",
          links: [
            { label: "Pruebas en preprod", href: "/pruebas" },
            { label: "Contracts Library", href: "https://github.com/input-output-hk/contracts-library" },
            { label: "Aviso legal", href: "/#aviso-legal" },
          ],
        },
      ],
      tagline: "Alquiler con camino a la propiedad, sobre Cardano.",
    },
  },
  en: {
    header: {
      productTrigger: "Product",
      residentsGroup: "Residents",
      transparencyGroup: "Transparency",
      mobileMenuGroup: "Menu",
      residents: [
        {
          title: "Every payment adds up",
          description: "Part rent, part equity in your name.",
          href: "/#cuotas",
        },
        {
          title: "Your savings, in escrow",
          description: "Locked inside a Cardano smart contract.",
          href: "/#escrow",
        },
      ],
      transparency: [
        {
          title: "What the contract guarantees",
          description: "Rules enforced directly by the validator.",
          href: "/#garantias",
        },
        {
          title: "Verify on-chain",
          description: "Real transactions on Cardano preprod.",
          href: "/pruebas",
        },
        {
          title: "Legal notice",
          description: "What equity tokens represent and what they don't.",
          href: "/#aviso-legal",
        },
      ],
      howItWorks: "How it works",
      whyExists: "Why it exists",
      whyExistsMobile: "Why Aire exists",
      cta: "Join Aire",
    },
    hero: {
      badge: "Rent-to-own · Argentina",
      title: "Your rent, the first brick of your home.",
      lead: "Aire turns part of each monthly payment into equity toward the home you live in. No mortgage needed, and no saving the entire down payment up front.",
      primaryCta: "Join Aire",
      howItWorksCta: "How it works",
      demoCta: "View the demo",
    },
    problem: {
      eyebrow: "The problem",
      body: "“Most sales fall through over a small gap.” Owners want to sell and even offer seller financing, yet deals stall: the buyer is missing 10–20% and neither party trusts the other.",
      link: "See what we found in the market",
    },
    howItWorks: {
      tag: "How it works",
      title: "Every payment *works*\nin two directions",
      collaboration: {
        id: "cuotas",
        title: "One payment, two destinations",
        description:
          "Each digital-dollar (tUSDM) payment splits automatically on Cardano: 75% goes as rent to the owner or fund, and 25% locks as your home savings.",
        actors: [
          { name: "Tenant · pays installment", active: true },
          { name: "Owner · receives rent", active: true },
          { name: "Investor · backs the fund", active: true },
          { name: "Notary · closes deed", active: true },
          { name: "Operator · non-custodial", active: false },
        ],
        diagramLabel: "Each payment flows through Aire's validator into rent and escrow savings",
      },
      reports: {
        id: "escrow",
        title: "On-chain escrow receipt",
        description:
          "The contract mints equity tokens 1:1 with your savings. No one can touch those funds: reach the target and they fund your down payment; leave early and they return to your wallet.",
        sheetPrefix: "PAYMENT",
        startCount: 12,
      },
      integrations: {
        title: "Three parties, one contract",
        description:
          "Tenant, owner, and fund run on the same Cardano rules — without relying on mutual trust or a custodian holding the funds.",
        tools: ["Escrow", "Fund", "tUSDM", "Deed"],
        activePrefix: "active · ",
        idleLabel: "4 pieces connected",
      },
      insights: {
        title: "Verifiable progress toward ownership",
        description:
          "Every paid installment adds on-chain equity toward your down-payment target and builds real credit history for the financing phase.",
        values: [8, 16, 25, 33, 42, 50, 58, 67, 75, 83, 92, 100],
        forecastFrom: 7,
        thresholdLabel: "FORECAST",
        actualPrefix: "pmt ",
        forecastPrefix: "proj. ",
        unit: "%",
      },
    },
    guarantees: {
      title: "What the contract guarantees",
      lead: "These rules don't rely on trusting us: a Cardano validator enforces them, backed by 39 tests that fail if any invariant breaks.",
      items: [
        {
          title: "Fixed destinations",
          body: "On completion, savings can only go to the owner. On exit, only back to you. Enforced by the contract, not a promise.",
        },
        {
          title: "A pause never traps you",
          body: "The operator can pause new payments if an issue arises, never your exit: your savings can always be withdrawn.",
        },
        {
          title: "Immutable terms",
          body: "Installment, savings split, target, owner, and resident are locked when opening the lease. Each payment only advances the counter.",
        },
        {
          title: "In digital dollars",
          body: "Installments are paid in a stablecoin (tUSDM on preprod), so inflation never erodes your savings.",
        },
      ],
      link: "Read the contract",
    },
    model: {
      ownersTitle: "For property owners",
      ownersBody:
        "You want to sell and finance directly, yet buyers distrust private deals and you lack a reliable way to collect backed installments. Aire acts as the neutral third party: you receive rent every month while the down payment builds in an escrow neither side can touch.",
      revenueTitle: "How Aire earns",
      revenueBody:
        "A fee on each installment plus a closing fee on completion, for originating the contract, vetting the resident, and coordinating the deed. We are validating exact rates through market interviews.",
    },
    nextStep: {
      eyebrow: "Next step · in design",
      title: "From escrow to credit: let the owner get paid today.",
      body: "Owners who finance a sale already create a receivable: a dollar-denominated installment balance backed by a first-lien mortgage. The next step is registering that credit on Cardano so investors can purchase it: the owner gets liquidity today, the buyer accesses financing, and the investor earns the installments backed by the mortgage. Aire lends none of its own capital—it originates, verifies, and services collection.",
    },
    comparison: {
      eyebrow: "Why credit instead of the house",
      title: "Tokenizing the house vs. tokenizing the credit",
      lead: "Most RWA projects try to fractionalize the property itself. At Aire we tokenize the contract and its payment stream instead — here are the concrete differences, pros, and cons.",
      caption: "Comparison between tokenizing a house and tokenizing the credit in Aire",
      dimensionHeader: "Dimension",
      houseHeader: "Tokenizing a house",
      creditHeader: "Tokenizing the credit",
      aireBadge: "Aire",
      mobileCreditLabel: "Tokenizing the credit · Aire",
      prosLabel: "Pros",
      consLabel: "Cons",
      rows: [
        {
          dimension: "What the token represents",
          house:
            "Economic fraction of a property via an SPV or trust; legal title never updates in the Land Registry on each token transfer.",
          credit:
            "A claim on a contractual payment stream (rent-to-own installments or a seller-financed balance backed by a first-lien mortgage).",
        },
        {
          dimension: "Property governance",
          house:
            "Hundreds of co-owners with no practical say: repairs, HOA fees, or selling depend on slow votes or a centralized manager.",
          credit:
            "A single title holder or trust and a resident with a direct incentive to care for the home while saving toward the deed.",
        },
        {
          dimension: "Liquidity & exit",
          house:
            "Exiting requires finding a buyer in an illiquid secondary market or waiting until the entire property is sold.",
          credit:
            "Monthly cash flow with every paid installment. In Aire's escrow, the tenant can also exit anytime and recover their savings without intermediaries.",
        },
        {
          dimension: "Source of yield",
          house:
            "Relies on square-meter appreciation (hard to price on-chain) and net rent after vacancy and maintenance.",
          credit:
            "Installments agreed in digital dollars (tUSDM) with clear amounts and terms: verifiable monthly income without subjective appraisals.",
        },
        {
          dimension: "Legal fit in Argentina",
          house:
            "Clashes with the Land Registry: a public deed cannot be split on-chain, forcing heavy corporate or trust wrappers per unit.",
          credit:
            "Assignment of receivables, collection rights, and financial trusts are well established under Argentina's Civil & Commercial Code; the deed remains with a notary.",
        },
        {
          dimension: "What blockchain adds",
          house:
            "Often serves merely as a digital receipt on top of an operation that stays almost entirely off-chain.",
          credit:
            "Cardano's validator executes the escrow, splits every payment into rent and savings, and builds auditable credit history.",
        },
      ],
      tradeoffs: [
        {
          id: "casa",
          badge: "Traditional real-estate RWA",
          title: "Tokenizing a house",
          subtitle: "Fractional ownership over a property",
          highlighted: false,
          pros: [
            "Gives retail investors small-ticket exposure to property appreciation.",
            "Simple retail story (“I own a fraction of an apartment”).",
            "Passive diversification across multiple properties without handling deeds.",
          ],
          cons: [
            "True title never lives on-chain: requires an SPV or trust per property and never replaces the public deed.",
            "Deadlocked governance when approving repairs, evictions, or when to sell.",
            "Exit liquidity depends on thin secondary markets or selling the entire asset.",
            "Opaque valuation tied to off-chain appraisals that cannot be verified on-chain.",
          ],
        },
        {
          id: "credito",
          badge: "Aire approach",
          title: "Tokenizing the credit",
          subtitle: "Installment cash flow & receivable backed by real collateral",
          highlighted: true,
          pros: [
            "Solves a real bottleneck: unlocks stalled sales missing 10–20% when the seller wants liquidity today.",
            "Predictable cash flow in digital dollars: measurable monthly rent and, in the credit phase, first-lien mortgage collateral.",
            "Aligned incentives: the resident living in the home is buying it, reducing vacancy and upkeep risk.",
            "Genuine use of Cardano: non-custodial escrow, automatic split per payment, and verifiable credit history.",
          ],
          cons: [
            "Default risk: property repossession or mortgage foreclosure in Argentina happens off-chain and is slow.",
            "Offering tokenized credit to the public requires a financial structure regulated by the CNV.",
            "No square-meter price upside: investors earn the rent or credit yield, not property appreciation.",
            "Public deed transfer and initial underwriting still rely on a notary and off-chain checks.",
          ],
        },
      ],
      footnote:
        "Today on Cardano preprod, the rent-to-own escrow and fund are live. Tokenized mortgage credit is in design and public distribution requires regulatory structuring with Argentina's CNV.",
    },
    cta: {
      title: "Watch a live payment split, straight from a wallet.",
      demoCta: "View the demo",
      codeCta: "View the code",
    },
    legal: [
      "Participation represents an economic right recorded against a trust, not direct legal title to the property. Neither returns nor closing timelines are guaranteed.",
      "Deed transfer and property valuation occur off-chain. The contract does not handle default enforcement or eviction. Cardano preprod prototype: uses no real money.",
      "Tokenized credit is not built yet. Offering it to the public requires a structure regulated by the CNV.",
    ],
    footer: {
      navAriaLabel: "Footer",
      groups: [
        {
          title: "Product",
          links: [
            { label: "How it works", href: "/#como-funciona" },
            { label: "Guarantees", href: "/#garantias" },
            { label: "Preprod demo", href: "/demo" },
          ],
        },
        {
          title: "Code",
          links: [
            { label: "Repository", href: REPO },
            { label: "Contract (Aiken)", href: code("on-chain/validators/lease.ak") },
            { label: "Specification", href: code("spec/rent-to-own.md") },
          ],
        },
        {
          title: "Evidence",
          links: [
            { label: "Preprod proofs", href: "/pruebas" },
            { label: "Contracts Library", href: "https://github.com/input-output-hk/contracts-library" },
            { label: "Legal notice", href: "/#aviso-legal" },
          ],
        },
      ],
      tagline: "Rent-to-own real estate on Cardano.",
    },
  },
};
