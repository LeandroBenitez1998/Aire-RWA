// The three end-to-end journeys, run on Cardano preprod and recorded in docs/preprod.md.
// Investor and keys run on the current scripts; the default journey ran on the previous lease script.
// ponytail: static list of real tx hashes; a live chain read adds nothing for a finished story.

export type JourneyStep = {
  title: string;
  detail: string;
  /** Who signs the transaction. */
  signer: string;
  /** Preprod transaction hash; absent for steps that happen off-chain or are a missed deadline. */
  tx?: string;
};

export type Journey = { id: string; title: string; lead: string; steps: JourneyStep[] };

export const JOURNEYS: Journey[] = [
  {
    id: "inversor",
    title: "Inversor: invierte y retira",
    lead: "Deposita tUSDM en el Fondo Aire, el alquiler sube el valor de cada cuotaparte y retira cuando quiere.",
    steps: [
      {
        title: "Deposita 5 tUSDM",
        detail: "Recibe 5 cuotapartes a 1,00 tUSDM cada una.",
        signer: "Inversor",
        tx: "6900474cc0d9d1534787e1635fb831d1c7ba578319af9239ea08063f7fcfae1a",
      },
      {
        title: "El alquiler entra al fondo",
        detail: "En la misma transacción que la cuota, el fondo crece 0,75 tUSDM. La cuotaparte pasa a 1,15.",
        signer: "Inquilino",
        tx: "fcd8f2a53c28558d37d41181700af023c2cd97cc228ed2765413d0900ac73a83",
      },
      {
        title: "Retira 2 cuotapartes",
        detail: "Con la cuotaparte a 1,30 tUSDM, las quema y recibe 2,60 tUSDM. Sin plazo mínimo.",
        signer: "Inversor",
        tx: "61940c5c9bf325fe85aab9f8c39aed4b36333cf06959b77c16d6fdc83bd06024",
      },
      {
        title: "Entra otro inversor",
        detail: "Deposita 5 tUSDM al precio del día, 1,4667 tUSDM: recibe 3,41 cuotapartes.",
        signer: "Inversor 2",
        tx: "ec595c441845d15a5416df2d9396a6271c8e182a66f12c4a7b70d7b6488a8984",
      },
    ],
  },
  {
    id: "llave",
    title: "Inquilino: de la cuota a la llave",
    lead: "Cada cuota es alquiler más ahorro. Al llegar a la meta, el contrato se cierra y recibe la llave.",
    steps: [
      {
        title: "Firma el contrato",
        detail: "Cuota de 1 tUSDM: 25% es ahorro. Meta de ahorro: 0,50 tUSDM.",
        signer: "Inquilino y Aire",
        tx: "41888dab052cceb7d9b54f0ee6ba14e8f91991d2c9abb975a3759905b597650f",
      },
      {
        title: "Paga la cuota 1",
        detail: "0,75 tUSDM de alquiler entran al fondo y 0,25 tUSDM de ahorro quedan en escrow, en una sola transacción.",
        signer: "Inquilino",
        tx: "fcd8f2a53c28558d37d41181700af023c2cd97cc228ed2765413d0900ac73a83",
      },
      {
        title: "Aire pausa el protocolo",
        detail: "Mientras está pausado, el contrato rechaza cuotas y depósitos. Salir con el ahorro sigue permitido.",
        signer: "Aire",
        tx: "4c05eb58236adeea93fd481048bd9a2d93d213c272780ba7428ece59835d8bbf",
      },
      {
        title: "Paga la cuota 2",
        detail: "Ya sin pausa. El ahorro llega a la meta: 0,50 tUSDM.",
        signer: "Inquilino",
        tx: "4d6ca840dc18236997e28ee51bf001c1ee81626d25f69771d176f8c4537d0d28",
      },
      {
        title: "Cierre del contrato",
        detail: "El ahorro entra al fondo como parte del pago y el contrato se cierra.",
        signer: "Inquilino y Aire",
        tx: "9e327c14a8454f588f07268aaa10d5962b418aefe7cc1b818ed8af9698c52b34",
      },
      {
        title: "Entrega de llave y escritura",
        detail: "Fuera de la cadena: Aire escritura la vivienda a nombre del inquilino.",
        signer: "Aire",
      },
    ],
  },
  {
    id: "impago",
    title: "Inquilino: deja de pagar",
    lead: "Si vence una cuota sin pago, Aire cierra el contrato y el ahorro vuelve al inquilino. Nunca queda trabado.",
    steps: [
      {
        title: "Firma el contrato",
        detail: "Cuota de 0,80 tUSDM. Para la demo, vence cada 10 minutos.",
        signer: "Inquilino y Aire",
        tx: "be0d09604754729affba5f230b4a98f0607a03c5bf0d5e7ebd97f7b47ef73ad7",
      },
      {
        title: "Paga la cuota 1",
        detail: "0,60 tUSDM de alquiler al fondo y 0,20 tUSDM de ahorro en escrow.",
        signer: "Inquilino",
        tx: "60754efb196d7c74719097c791b7592153975320e7c8f79d8d15f59a085d2acc",
      },
      {
        title: "Vence la cuota 2 sin pago",
        detail: "Antes del vencimiento el contrato rechaza el cierre por impago.",
        signer: "—",
      },
      {
        title: "Cierre por impago",
        detail: "Aire cierra el contrato y los 0,20 tUSDM de ahorro vuelven al inquilino.",
        signer: "Aire",
        tx: "3cb2b348f6bcdf9c64de9ac740be4beb1e79882d80e3ce1b6be330b19adf0bfb",
      },
    ],
  },
];
