// Aire rent-to-own lease: legal model text. Pure, so it is unit-tested.
//
// Adapted from a standard Argentine residential lease, rewritten for Aire's
// mechanics (spec/rent-to-own.md): the installment is split into rent and
// escrow savings, the tenant may exit at any time, and a purchase right opens
// when the savings reach the target. Every number that exists on chain is
// filled in from the lease; the rest stays as a blank for the parties.
// DRAFT: it must be reviewed by a licensed lawyer before real use.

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

export const CONTRACT_NOTICE =
  "Borrador de modelo para la demo en Cardano preprod. No es asesoramiento legal: debe revisarlo un abogado matriculado antes de usarse con personas reales. Los montos en tUSDM salen del contrato en la cadena; el resto son espacios en blanco para completar.";

export function contractSections(t: ContractTerms = {}): ContractSection[] {
  const installment = t.installment ?? BLANK;
  const rent = t.rent ?? BLANK;
  const equity = t.equity ?? BLANK;
  const percent = t.equityPercent === undefined ? BLANK : `${t.equityPercent}%`;
  const target = t.target ?? BLANK;
  const count = t.installmentsToTarget === undefined ? BLANK : String(t.installmentsToTarget);
  const escrow = t.escrowAddress ?? BLANK;
  const resident = t.residentAddress ?? BLANK;
  const days = t.periodDays ?? 30;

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
