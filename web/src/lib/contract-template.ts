// Aire rent-to-own lease: legal model text. Pure, so it is unit-tested.
//
// Adapted from a standard Argentine residential lease, rewritten for Aire's
// mechanics (spec/rent-to-own.md): the installment is split into rent and
// escrow savings, the tenant may exit at any time, and a purchase right opens
// when the savings reach the target. Every number that exists on chain is
// filled in from the lease; the rest stays as a blank for the parties.
// DRAFT: it must be reviewed by a licensed lawyer before real use.

import type { Locale } from "./locale.ts";

export const BLANK = "____________";

export type ContractTerms = {
  /** Already formatted, e.g. "1,00 tUSDM". Blank when the lease is not loaded. */
  installment?: string;
  rent?: string;
  equity?: string;
  /** Share of each installment that goes to escrow, 0–100. */
  equityPercent?: number;
  target?: string;
  /** Installments needed to reach the target. */
  installmentsToTarget?: number;
  escrowAddress?: string;
  residentAddress?: string;
  periodDays?: number;
};

export type ContractSection = { id: string; title: string; paragraphs: string[] };

export function contractNotice(locale: Locale = "es"): string {
  if (locale === "en") {
    return "Draft template for the Cardano preprod demo. Not legal advice: must be reviewed by a licensed attorney before real-world use. Amounts in tUSDM come from the on-chain contract; remaining fields stay blank for the parties.";
  }
  return "Borrador de modelo para la demo en Cardano preprod. No es asesoramiento legal: debe revisarlo un abogado matriculado antes de usarse con personas reales. Los montos en tUSDM salen del contrato en la cadena; el resto son espacios en blanco para completar.";
}

export const CONTRACT_NOTICE = contractNotice("es");

export function contractSections(t: ContractTerms = {}, locale: Locale = "es"): ContractSection[] {
  const installment = t.installment ?? BLANK;
  const rent = t.rent ?? BLANK;
  const equity = t.equity ?? BLANK;
  const percent = t.equityPercent === undefined ? BLANK : `${t.equityPercent}%`;
  const target = t.target ?? BLANK;
  const count = t.installmentsToTarget === undefined ? BLANK : String(t.installmentsToTarget);
  const escrow = t.escrowAddress ?? BLANK;
  const resident = t.residentAddress ?? BLANK;
  const days = t.periodDays ?? 30;

  if (locale === "en") {
    return [
      {
        id: "partes",
        title: "FIRST — PARTIES",
        paragraphs: [
          `LANDLORD & OPERATOR: ${BLANK}, ID/Tax ID No. ${BLANK}, domiciled at ${BLANK}, acting on their own behalf or as trustee of the trust ${BLANK} holding title to the Property (hereinafter, "the Landlord").`,
          `TENANT: ${BLANK}, ID No. ${BLANK}, domiciled at ${BLANK} (hereinafter, "the Tenant"). Their Cardano wallet, to which equity tokens are minted, is ${resident}.`,
        ],
      },
      {
        id: "objeto",
        title: "SECOND — PURPOSE",
        paragraphs: [
          `The Landlord leases to the Tenant the property located at ${BLANK}, Floor ${BLANK}, Apt. ${BLANK}, City of ${BLANK}, Province of ${BLANK} (hereinafter, "the Property"), intended exclusively as residential housing for the Tenant and their household, excluding any commercial, industrial, or paid lodging use.`,
          `This lease includes an option to purchase the Property under the terms of Clause SIXTH.`,
        ],
      },
      {
        id: "plazo",
        title: "THIRD — TERM",
        paragraphs: [
          `The lease term is agreed for ${BLANK} (${BLANK}) years, starting on ${BLANK} ${BLANK}, ${BLANK}. The term is freely agreed and may not exceed the statutory maximum of twenty (20) years.`,
          `This agreement ends earlier if the Tenant exercises the purchase option (Clause SIXTH), exits the lease (Clause SEVENTH), or is declared in default (Clause EIGHTH).`,
        ],
      },
      {
        id: "cuota",
        title: "FOURTH — INSTALLMENT, CURRENCY & PAYMENT METHOD",
        paragraphs: [
          `The installment is fixed at ${installment} every ${days} calendar days, payable in tUSDM — a dollar-denominated stablecoin — from the Tenant's wallet to the Cardano smart contract identified in Clause FIFTH. Any third party may pay an installment on behalf of the Tenant.`,
          `Each installment splits automatically without intervention by the parties: (a) ${rent} is rent and is credited to the Landlord's account or the designated fund; (b) ${equity} (${percent} of the installment) is the Tenant's savings and remains locked in escrow in their name.`,
          `The installment amount is fixed. It is not indexed or adjusted for exchange rates. Any modification requires a new written agreement by both parties and opening a new on-chain contract.`,
        ],
      },
      {
        id: "escrow",
        title: "FIFTH — ESCROW & EQUITY PARTICIPATION",
        paragraphs: [
          `The Tenant's savings are held in an escrow smart contract on Cardano at address ${escrow}. Its rules are public and execute automatically.`,
          `For each unit of tUSDM entering escrow, one equity token is minted to the Tenant so that the escrow balance and minted tokens match at all times. Those tokens serve as the receipt of accumulated savings.`,
          `Neither the Landlord nor the Operator may withdraw or dispose of escrowed savings. Funds may only leave in the three cases defined in this contract: purchase (Clause SIXTH), exit (SEVENTH), and default (EIGHTH).`,
          `Equity tokens represent an economic right of the Tenant over accumulated savings. They are not legal title to the Property, whose ownership remains registered to its title holder until the deed is executed.`,
        ],
      },
      {
        id: "compra",
        title: "SIXTH — TARGET & PURCHASE OPTION",
        paragraphs: [
          `The parties set the equity target at ${target}, reached after ${count} paid installments. The sale price of the Property is UNITED STATES DOLLARS ${BLANK} (USD ${BLANK}).`,
          `Upon reaching the target, the Tenant may exercise the purchase option. Both parties co-sign contract completion on-chain and the escrowed savings pass to the Landlord as a down payment toward the purchase price.`,
          `The remaining balance, USD ${BLANK}, shall be settled via ${BLANK} (for example, a mortgage loan, personal savings, or seller-financed installments backed by a mortgage). The public deed transferring title shall be executed within ${BLANK} days after exercising the option before notary ${BLANK}. Deed, stamp, and tax expenses shall be borne by ${BLANK}.`,
          `Title transfer occurs off-chain via public deed. Until it is executed, the Landlord may not sell or encumber the Property in any way that prevents transfer.`,
        ],
      },
      {
        id: "salida",
        title: "SEVENTH — TENANT EXIT",
        paragraphs: [
          `The Tenant may leave the lease at any time by signing the exit transaction with their wallet. In that transaction, their equity tokens are burned and 100% of escrowed savings return to them, minus network fees.`,
          `Exit remains available even when the protocol is paused (Clause NINTH) and does not require the Landlord's signature or approval. No early-termination penalty applies.`,
          `Exit does not refund prior rent portions, which correspond to occupancy of the Property. The Tenant shall vacate and return the Property within ${BLANK} calendar days of exit.`,
          `To execute an exit, the Tenant must hold all their equity tokens. Transferring them to another wallet forfeits the ability to exit through this mechanism.`,
        ],
      },
      {
        id: "mora",
        title: "EIGHTH — DEFAULT",
        paragraphs: [
          `If an installment goes unpaid past its due date, including the grace period fixed at contract creation, the Landlord may declare default by signing contract closure on-chain.`,
          `Upon default, the contract closes and escrowed savings are returned in full to the Tenant. Equity tokens remain in the Tenant's wallet as a historical receipt of prior payments.`,
          `Once default is declared, the Tenant shall return the Property within ${BLANK} calendar days. Property restitution and, if necessary, eviction are handled off-chain through applicable legal channels.`,
        ],
      },
      {
        id: "pausa",
        title: "NINTH — PROTOCOL PAUSE",
        paragraphs: [
          `The protocol administrator may pause the protocol. During a pause, new installments and completion cannot be processed. Tenant exit and default closure are never blocked, ensuring a pause can never trap savings.`,
          `The on-chain validator does not prevent declaring default during a pause. Accordingly, the Landlord agrees not to declare default for any installment the Tenant could not pay due to a pause, and the due date is extended for the duration of the pause.`,
        ],
      },
      {
        id: "locatario",
        title: "TENTH — TENANT OBLIGATIONS",
        paragraphs: [
          `The Tenant agrees to: (a) pay each installment on time; (b) maintain the Property in good condition and return it in the same state aside from normal wear and tear; (c) make no structural alterations without written consent from the Landlord; (d) not assign or sublease in whole or in part without prior written consent; (e) permit inspection of the Property upon forty-eight (48) hours' prior notice; (f) pay ordinary HOA fees and utilities at their expense; (g) use the Property solely as a residence; (h) promptly report any damage requiring repairs covered by the Landlord.`,
        ],
      },
      {
        id: "locador",
        title: "ELEVENTH — LANDLORD OBLIGATIONS",
        paragraphs: [
          `The Landlord agrees to: (a) deliver the Property fit for the agreed residential use; (b) maintain it and perform necessary repairs not borne by the Tenant; (c) refrain from disturbing peaceful enjoyment; (d) pay property taxes and levies assessed on the Property; (e) not dispose of escrowed savings outside the cases in Clause FIFTH; (f) execute the transfer deed if the Tenant exercises the purchase option under Clause SIXTH.`,
        ],
      },
      {
        id: "garantia",
        title: "TWELFTH — SECURITY DEPOSIT",
        paragraphs: [
          `No security deposit is required. Escrowed savings belong to the Tenant and cannot be seized for unpaid rent, HOA dues, or repairs; upon non-payment, the Landlord relies on the default mechanism in Clause EIGHTH and legal remedies to recover the Property and claim amounts owed.`,
          `Additional collateral agreed by the parties, if any: ${BLANK}.`,
        ],
      },
      {
        id: "estado",
        title: "THIRTEENTH — CONDITION OF THE PROPERTY",
        paragraphs: [
          `The Property is delivered in the condition described in the handover report, signed separately and incorporated into this agreement.`,
        ],
      },
      {
        id: "riesgos",
        title: "FOURTEENTH — RISKS & LIMITATIONS",
        paragraphs: [
          `The parties acknowledge that: (a) the Landlord or Operator is the trusted party for executing the public deed and for property valuation, both of which exist off-chain; (b) the blockchain records payments and savings but does not replace a public deed to transfer title; (c) the Cardano preprod testnet and demo tUSDM carry no real economic value.`,
        ],
      },
      {
        id: "disposiciones",
        title: "FIFTEENTH — NOTICES, JURISDICTION & GOVERNING LAW",
        paragraphs: [
          `The parties establish special domiciles at the addresses set forth in Clause FIRST; any change must be formally notified.`,
          `For any dispute, the parties submit to the Ordinary Courts of the city of ${BLANK}, waiving any other venue.`,
          `This agreement is governed by the Argentine National Civil and Commercial Code (leases: Arts. 1187–1226; trusts, if the Property is held in one: Arts. 1666 et seq.) and other applicable regulations.`,
          `In witness whereof, the parties execute two (2) identical counterparts and co-sign with their wallets to open the on-chain contract at the place and date first written above.`,
        ],
      },
    ];
  }

  return [
    {
      id: "partes",
      title: "PRIMERA — PARTES",
      paragraphs: [
        `LOCADOR/A Y OPERADOR/A: ${BLANK}, D.N.I./C.U.I.T. N.° ${BLANK}, con domicilio en ${BLANK}, quien actúa por cuenta propia o como administrador/a del fideicomiso ${BLANK} titular del Inmueble (en adelante, "el/la Locador/a").`,
        `LOCATARIO/A: ${BLANK}, D.N.I. N.° ${BLANK}, con domicilio en ${BLANK} (en adelante, "el/la Locatario/a"). Su billetera en Cardano, a la que se acreditan los tokens de participación, es ${resident}.`,
      ],
    },
    {
      id: "objeto",
      title: "SEGUNDA — OBJETO",
      paragraphs: [
        `El/la Locador/a da en locación al/a la Locatario/a el inmueble ubicado en ${BLANK}, Piso ${BLANK}, Dpto. ${BLANK}, Localidad de ${BLANK}, Provincia de ${BLANK} (en adelante, "el Inmueble"), destinado exclusivamente a vivienda del/de la Locatario/a y su grupo familiar conviviente, con exclusión de todo uso comercial, industrial o de hospedaje remunerado.`,
        `Este contrato incluye una opción de compra del Inmueble en los términos de la cláusula SEXTA.`,
      ],
    },
    {
      id: "plazo",
      title: "TERCERA — PLAZO",
      paragraphs: [
        `La locación se pacta por ${BLANK} (${BLANK}) años, contados desde el ${BLANK} de ${BLANK} de ${BLANK}. El plazo se fija libremente y no puede superar el máximo legal de veinte (20) años.`,
        `El contrato termina antes si el/la Locatario/a ejerce la opción de compra (cláusula SEXTA), sale del contrato (cláusula SÉPTIMA) o se declara la mora (cláusula OCTAVA).`,
      ],
    },
    {
      id: "cuota",
      title: "CUARTA — CUOTA, MONEDA Y FORMA DE PAGO",
      paragraphs: [
        `La cuota se fija en ${installment} cada ${days} días corridos, pagadera en tUSDM, una moneda estable en dólares, desde la billetera del/de la Locatario/a al contrato inteligente de Cardano que se identifica en la cláusula QUINTA. Cualquier persona puede pagar la cuota en nombre del/de la Locatario/a.`,
        `Cada cuota se divide automáticamente, sin intervención de las partes: (a) ${rent} es alquiler y se acredita en la cuenta del/de la Locador/a o del fondo que este/a designe; (b) ${equity} (${percent} de la cuota) es ahorro del/de la Locatario/a y queda bloqueado en el escrow a su nombre.`,
        `La cuota es fija. No se ajusta por índices ni por tipo de cambio. Cualquier modificación exige un nuevo acuerdo escrito de ambas partes y la apertura de un nuevo contrato en la cadena.`,
      ],
    },
    {
      id: "escrow",
      title: "QUINTA — ESCROW Y PARTICIPACIÓN",
      paragraphs: [
        `El ahorro del/de la Locatario/a se guarda en un escrow, que es un contrato inteligente en Cardano en la dirección ${escrow}. Las reglas de ese contrato son públicas y se cumplen automáticamente.`,
        `Por cada unidad de tUSDM que ingresa al escrow se emite al/a la Locatario/a un token de participación, de modo que el saldo del escrow y los tokens emitidos coinciden en todo momento. Esos tokens registran el ahorro acumulado.`,
        `Ni el/la Locador/a ni el/la Operador/a pueden retirar ni disponer del ahorro en el escrow. Solo puede salir en los tres casos previstos en este contrato: compra (cláusula SEXTA), salida (SÉPTIMA) y mora (OCTAVA).`,
        `Los tokens de participación representan un derecho económico del/de la Locatario/a sobre lo ahorrado. No son título de propiedad del Inmueble, cuyo dominio se mantiene a nombre de su titular hasta la escritura.`,
      ],
    },
    {
      id: "compra",
      title: "SEXTA — META Y OPCIÓN DE COMPRA",
      paragraphs: [
        `Las partes fijan como meta de participación ${target}, que se alcanza con ${count} cuotas pagadas. El precio de venta del Inmueble es de DÓLARES ESTADOUNIDENSES ${BLANK} (USD ${BLANK}).`,
        `Al alcanzar la meta, el/la Locatario/a puede ejercer la opción de compra. Ambas partes firman en la cadena la finalización del contrato y el ahorro del escrow pasa al/a la Locador/a como pago a cuenta del precio.`,
        `El saldo del precio, USD ${BLANK}, se cancelará mediante ${BLANK} (por ejemplo, un crédito hipotecario, ahorro propio o un pago en cuotas con garantía hipotecaria). La escritura traslativa de dominio se otorgará dentro de los ${BLANK} días de ejercida la opción, ante el escribano ${BLANK}. Los gastos de escrituración, sellados e impuestos estarán a cargo de ${BLANK}.`,
        `La transferencia del dominio ocurre fuera de la cadena, en la escritura. Hasta que se otorgue, el/la Locador/a no puede vender ni gravar el Inmueble de modo que impida esa escritura.`,
      ],
    },
    {
      id: "salida",
      title: "SÉPTIMA — SALIDA DEL LOCATARIO",
      paragraphs: [
        `El/la Locatario/a puede dejar el contrato en cualquier momento, firmando la salida con su billetera. En ese acto se destruyen sus tokens de participación y recibe el 100% del ahorro del escrow, descontando solo las comisiones de red.`,
        `La salida funciona aunque el protocolo esté en pausa (cláusula NOVENA) y no requiere la firma ni la autorización del/de la Locador/a. No se aplica ninguna penalidad por rescisión anticipada.`,
        `La salida no devuelve las cuotas de alquiler ya pagadas, que corresponden al uso del Inmueble. El/la Locatario/a restituirá el Inmueble dentro de los ${BLANK} días corridos de la salida.`,
        `Para poder salir, el/la Locatario/a debe conservar todos sus tokens de participación. Si los transfiere a otra billetera, pierde la posibilidad de salir por esta vía.`,
      ],
    },
    {
      id: "mora",
      title: "OCTAVA — MORA",
      paragraphs: [
        `Si una cuota no se paga hasta su fecha de vencimiento, incluido el plazo de gracia que el contrato fija al abrirse, el/la Locador/a puede declarar la mora firmando el cierre del contrato en la cadena.`,
        `Con la mora, el contrato se cierra y el ahorro del escrow se devuelve íntegro al/a la Locatario/a. Los tokens de participación quedan en su billetera como registro de lo pagado.`,
        `Declarada la mora, el/la Locatario/a restituirá el Inmueble dentro de los ${BLANK} días corridos. La restitución y, de ser necesario, el desalojo se tramitan fuera de la cadena, por las vías legales que correspondan.`,
      ],
    },
    {
      id: "pausa",
      title: "NOVENA — PAUSA DEL PROTOCOLO",
      paragraphs: [
        `El administrador del protocolo puede pausarlo. Durante la pausa no se pueden pagar cuotas ni finalizar el contrato por compra. Nunca se bloquea la salida del/de la Locatario/a ni el cierre por mora, de modo que una pausa no deja atrapado ningún ahorro.`,
        `El contrato en la cadena no impide declarar la mora durante una pausa. Por eso el/la Locador/a se obliga a no declarar la mora por una cuota que el/la Locatario/a no pudo pagar a causa de la pausa, y la fecha de vencimiento se prorroga por el tiempo que esta dure.`,
      ],
    },
    {
      id: "locatario",
      title: "DÉCIMA — OBLIGACIONES DEL LOCATARIO",
      paragraphs: [
        `El/la Locatario/a se obliga a: (a) pagar puntualmente la cuota; (b) conservar el Inmueble en buen estado y restituirlo en iguales condiciones, salvo el desgaste normal; (c) no realizar obras sin consentimiento escrito del/de la Locador/a; (d) no ceder ni sublocar, total ni parcialmente, sin consentimiento previo y escrito; (e) permitir el acceso al Inmueble para verificar su estado, con aviso previo de cuarenta y ocho (48) horas; (f) pagar expensas ordinarias y servicios públicos a su cargo; (g) no destinar el Inmueble a un uso distinto del habitacional; (h) avisar de inmediato cualquier daño que requiera reparación a cargo del/de la Locador/a.`,
      ],
    },
    {
      id: "locador",
      title: "UNDÉCIMA — OBLIGACIONES DEL LOCADOR",
      paragraphs: [
        `El/la Locador/a se obliga a: (a) entregar el Inmueble apto para el uso convenido; (b) conservarlo y hacer las reparaciones necesarias que no estén a cargo del/de la Locatario/a; (c) no perturbar el uso y goce pacífico; (d) pagar los impuestos y tasas que gravan el Inmueble; (e) no disponer del ahorro del escrow fuera de los casos de la cláusula QUINTA; (f) otorgar la escritura si el/la Locatario/a ejerce la opción de compra conforme a la cláusula SEXTA.`,
      ],
    },
    {
      id: "garantia",
      title: "DUODÉCIMA — GARANTÍA",
      paragraphs: [
        `No se exige depósito en garantía. El ahorro del escrow pertenece al/a la Locatario/a y no responde por deudas de alquiler, expensas ni reparaciones; ante el incumplimiento, el/la Locador/a cuenta con la mora de la cláusula OCTAVA y las vías legales para recuperar el Inmueble y reclamar lo adeudado.`,
        `Garantía adicional que las partes pacten, si la hubiera: ${BLANK}.`,
      ],
    },
    {
      id: "estado",
      title: "DECIMOTERCERA — ESTADO DEL INMUEBLE",
      paragraphs: [
        `El Inmueble se entrega en el estado descripto en el acta de entrega, que se firma por separado y forma parte de este contrato.`,
      ],
    },
    {
      id: "riesgos",
      title: "DECIMOCUARTA — RIESGOS Y LIMITACIONES",
      paragraphs: [
        `Las partes reconocen que: (a) el/la Locador/a u Operador/a es la parte de confianza para otorgar la escritura y para el valor del Inmueble, que existen fuera de la cadena; (b) la cadena registra los pagos y el ahorro, pero no reemplaza a la escritura pública para transferir el dominio; (c) la red de prueba de Cardano (preprod) y el tUSDM de prueba de esta demo no tienen valor económico.`,
      ],
    },
    {
      id: "disposiciones",
      title: "DECIMOQUINTA — DOMICILIOS, JURISDICCIÓN Y NORMAS",
      paragraphs: [
        `Las partes constituyen domicilios especiales en los indicados en la cláusula PRIMERA; cualquier cambio se notifica de modo fehaciente.`,
        `Para toda controversia, las partes se someten a los Tribunales Ordinarios de la ciudad de ${BLANK}, con renuncia a cualquier otro fuero.`,
        `Este contrato se rige por el Código Civil y Comercial de la Nación (locación: arts. 1187 a 1226; fideicomiso, si el Inmueble pertenece a uno: arts. 1666 y siguientes) y las demás normas aplicables.`,
        `En prueba de conformidad, las partes firman dos (2) ejemplares de un mismo tenor, y además co-firman con sus billeteras la apertura del contrato en la cadena, en el lugar y fecha indicados al comienzo.`,
      ],
    },
  ];
}
