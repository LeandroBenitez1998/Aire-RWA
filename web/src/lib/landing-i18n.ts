import type { InkOrbitFeaturesProps } from "@/components/ui/ink-orbit-features";
import type { Locale } from "@/lib/locale";
import { REPO, code } from "@/lib/links";

export type { Locale };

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
    demoVideos: string;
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
      residentsGroup: "Inversores",
      transparencyGroup: "Transparencia",
      mobileMenuGroup: "Menú",
      residents: [
        {
          title: "De dónde sale el rendimiento",
          description: "Cada cuota paga renta al fondo y sube tu cuotaparte.",
          href: "/#cuotas",
        },
        {
          title: "El compromiso del inquilino",
          description: "Su ahorro queda bloqueado en escrow en Cardano.",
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
      demoVideos: "Videos guía",
      cta: "Invertir en la demo",
    },
    hero: {
      badge: "Fondo de alquiler con opción a compra · Argentina",
      title: "Renta en dólares de casas que sus inquilinos compran.",
      lead: "Comprás cuotapartes tokenizadas del Fondo Aire. El fondo compra la vivienda, el inquilino paga una cuota mensual en dólares digitales y esa renta sube el valor de tu cuotaparte. Todo verificable en Cardano.",
      primaryCta: "Invertir en la demo",
      howItWorksCta: "Cómo funciona",
      demoCta: "Ver pruebas on-chain",
    },
    problem: {
      eyebrow: "La oportunidad",
      body: "“La mayoría de las ventas no se concretan porque falta poca plata.” Al comprador le falta un 10–20% y no consigue crédito. Aire pone el capital: el fondo compra la vivienda, el residente la alquila con opción a compra y cada cuota es renta para los inversores.",
      link: "Ver lo que encontramos en el mercado",
    },
    howItWorks: {
      tag: "Cómo funciona",
      title: "Cada cuota *trabaja*\nen dos direcciones",
      collaboration: {
        id: "cuotas",
        title: "Una cuota, dos destinos",
        description:
          "Cada cuota en dólares digitales (tUSDM) se divide sola en Cardano: el 75% es renta que entra al fondo y sube el valor de la cuotaparte; el 25% queda bloqueado como ahorro del inquilino.",
        actors: [
          { name: "Inversor · compra cuotapartes", active: true },
          { name: "Fondo · compra la vivienda", active: true },
          { name: "Inquilino · paga cuota", active: true },
          { name: "Escribano · escritura", active: true },
          { name: "Operador · sin custodia", active: false },
        ],
        diagramLabel: "Cada cuota pasa por el validador de Aire hacia la renta y el ahorro en escrow",
      },
      reports: {
        id: "escrow",
        title: "El ahorro del inquilino, en escrow",
        description:
          "Es su compromiso con la compra, con tokens 1:1 con lo ahorrado. Al llegar a la meta, ese ahorro entra al fondo como anticipo; si se va antes, vuelve a su wallet y la vivienda sigue en el fideicomiso del fondo.",
        sheetPrefix: "CUOTA",
        startCount: 12,
      },
      integrations: {
        title: "Inversor, fondo e inquilino: un mismo contrato",
        description:
          "El capital del fondo sale solo con la firma de varios administradores y solo hacia el vendedor. La renta vuelve por el mismo contrato. Nadie custodia la plata por fuera de Cardano.",
        tools: ["Fondo", "Escrow", "tUSDM", "Escritura"],
        activePrefix: "activo · ",
        idleLabel: "4 piezas conectadas",
      },
      insights: {
        title: "Rendimiento verificable, cuota a cuota",
        description:
          "Cada cuota pagada queda registrada on-chain: la renta que cobró el fondo y el avance del inquilino hacia la compra se pueden auditar en cualquier momento.",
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
      lead: "Estas reglas no dependen de confiar en nosotros: las hacen cumplir los validadores del fondo y del contrato de alquiler en Cardano, con 139 tests que fallan si alguna se rompe.",
      items: [
        {
          title: "Capital con varias firmas",
          body: "La plata del fondo solo sale con la firma de varios administradores y solo hacia el vendedor de la vivienda. Lo exige el contrato, no una promesa.",
        },
        {
          title: "Pausa de emergencia",
          body: "Ante un problema, el operador puede frenar los pagos nuevos. La pausa nunca traba la salida del inquilino ni el cierre por mora.",
        },
        {
          title: "Precio justo de cuotaparte",
          body: "Entrás y salís al valor real: caja más lo invertido en casas, dividido por las cuotapartes. Nadie entra barato a costa de otro inversor.",
        },
        {
          title: "La renta llega al fondo, en dólares",
          body: "Cada cuota paga la renta directo al fondo en una stablecoin (tUSDM en preprod). Términos fijos desde la firma: cuota, meta y residente no cambian.",
        },
      ],
      link: "Leer el contrato",
    },
    model: {
      ownersTitle: "Los riesgos, claros",
      ownersBody:
        "Si el inquilino deja de pagar, el operador cierra el contrato por mora y el inquilino recupera su ahorro; la vivienda sigue en el fideicomiso del fondo, pero la restitución es fuera de la cadena y lenta. Retirás contra la caja del fondo: lo invertido en casas vuelve cuando se vende o se escritura.",
      revenueTitle: "Cómo gana Aire",
      revenueBody:
        "Un fee sobre cada cuota y un fee de cierre al completar, por originar el contrato, evaluar al residente y gestionar la escritura. El resto de la renta es para los inversores. Los montos los estamos validando en entrevistas.",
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
      title: "Invertí en el fondo y mirá subir tu cuotaparte, desde una wallet.",
      demoCta: "Invertir en la demo",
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
            { label: "Videos guía", href: "/demo-videos" },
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
      tagline: "Un fondo de viviendas con renta verificable, sobre Cardano.",
    },
  },
  en: {
    header: {
      productTrigger: "Product",
      residentsGroup: "Investors",
      transparencyGroup: "Transparency",
      mobileMenuGroup: "Menu",
      residents: [
        {
          title: "Where the yield comes from",
          description: "Each installment pays rent into the fund and lifts your share.",
          href: "/#cuotas",
        },
        {
          title: "The tenant's commitment",
          description: "Their savings stay locked in escrow on Cardano.",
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
      demoVideos: "Demo videos",
      cta: "Invest in the demo",
    },
    hero: {
      badge: "Rent-to-own fund · Argentina",
      title: "Dollar rent from homes their tenants are buying.",
      lead: "You buy tokenized shares of the Aire Fund. The fund buys the home, the tenant pays a monthly installment in digital dollars, and that rent raises the value of your share. All verifiable on Cardano.",
      primaryCta: "Invest in the demo",
      howItWorksCta: "How it works",
      demoCta: "See on-chain proofs",
    },
    problem: {
      eyebrow: "The opportunity",
      body: "“Most sales fall through over a small gap.” The buyer is missing 10–20% and cannot get credit. Aire brings the capital: the fund buys the home, the resident rents it with an option to buy, and every installment is rent for investors.",
      link: "See what we found in the market",
    },
    howItWorks: {
      tag: "How it works",
      title: "Every payment *works*\nin two directions",
      collaboration: {
        id: "cuotas",
        title: "One payment, two destinations",
        description:
          "Each digital-dollar (tUSDM) installment splits automatically on Cardano: 75% is rent that enters the fund and lifts the share value; 25% locks as the tenant's savings.",
        actors: [
          { name: "Investor · buys shares", active: true },
          { name: "Fund · buys the home", active: true },
          { name: "Tenant · pays installment", active: true },
          { name: "Notary · closes deed", active: true },
          { name: "Operator · non-custodial", active: false },
        ],
        diagramLabel: "Each payment flows through Aire's validator into rent and escrow savings",
      },
      reports: {
        id: "escrow",
        title: "The tenant's savings, in escrow",
        description:
          "It is their commitment to buy, with tokens 1:1 with the savings. At the target, those savings enter the fund as the down payment; if they leave early, the savings return to their wallet and the home stays in the fund's trust.",
        sheetPrefix: "PAYMENT",
        startCount: 12,
      },
      integrations: {
        title: "Investor, fund, and tenant: one contract",
        description:
          "Fund capital leaves only with several managers' signatures and only to the seller. Rent comes back through the same contract. No one holds the money outside Cardano.",
        tools: ["Fund", "Escrow", "tUSDM", "Deed"],
        activePrefix: "active · ",
        idleLabel: "4 pieces connected",
      },
      insights: {
        title: "Verifiable yield, installment by installment",
        description:
          "Every paid installment is recorded on-chain: the rent the fund collected and the tenant's progress toward buying can be audited at any time.",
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
      lead: "These rules don't rely on trusting us: the fund and lease validators on Cardano enforce them, backed by 139 tests that fail if any rule breaks.",
      items: [
        {
          title: "Multi-signature capital",
          body: "Fund money leaves only with several managers' signatures and only to the home's seller. Enforced by the contract, not a promise.",
        },
        {
          title: "Emergency pause",
          body: "If an issue arises, the operator can stop new payments. The pause never blocks the tenant's exit or a default closing.",
        },
        {
          title: "Fair share price",
          body: "You enter and leave at real value: cash plus capital in homes, divided by shares. No one buys in cheap at another investor's expense.",
        },
        {
          title: "Rent reaches the fund, in dollars",
          body: "Each installment pays rent straight into the fund in a stablecoin (tUSDM on preprod). Terms are fixed at signing: installment, target, and resident never change.",
        },
      ],
      link: "Read the contract",
    },
    model: {
      ownersTitle: "The risks, stated plainly",
      ownersBody:
        "If the tenant stops paying, the operator closes the lease for default and the tenant recovers their savings; the home stays in the fund's trust, but repossession happens off-chain and slowly. You withdraw against the fund's cash: capital in homes returns when a home is sold or deeded.",
      revenueTitle: "How Aire earns",
      revenueBody:
        "A fee on each installment plus a closing fee on completion, for originating the contract, vetting the resident, and coordinating the deed. The rest of the rent goes to investors. We are validating exact rates through market interviews.",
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
      title: "Invest in the fund and watch your share rise, straight from a wallet.",
      demoCta: "Invest in the demo",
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
            { label: "Demo videos", href: "/demo-videos" },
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
      tagline: "A housing fund with verifiable rent, on Cardano.",
    },
  },
};
