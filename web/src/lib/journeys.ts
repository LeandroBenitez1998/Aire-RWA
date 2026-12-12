// The three end-to-end journeys, run on Cardano preprod and recorded in docs/preprod.md.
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
        title: "Deposita 20 tUSDM",
        detail: "Recibe 20 cuotapartes a 1,00 tUSDM cada una.",
        signer: "Inversor",
        tx: "0f30fb4a23ac38afa96fc76af0f5e52626bd993ee70dbc498a014868e9c24b61",
      },
      {
        title: "El alquiler entra al fondo",
        detail: "Cada cuota del inquilino manda 0,75 tUSDM de alquiler al fondo.",
        signer: "Inquilino",
        tx: "4e1771e185d4ca994c0243987f82ed0d23814b3ab40ea47cd00e85c2e0a6d93a",
      },
      {
        title: "Deposita 5 tUSDM más",
        detail: "La cuotaparte ya vale 1,215 tUSDM: recibe 4,12 cuotapartes.",
        signer: "Inversor",
        tx: "2ab6cb1753bc10815dfa16eec8e789288f74183713cae9116f658eb8604b1cf8",
      },
      {
        title: "Retira 10 cuotapartes",
        detail: "Las quema y recibe 12,15 tUSDM. Sin plazo mínimo.",
        signer: "Inversor",
        tx: "3962b9cdbf6dfa8138c2581cba4020c14e23f099a8c74c5fe23ce97d1c1d9e14",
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
        detail: "Cuota de 0,80 tUSDM: 25% es ahorro. Meta de ahorro: 0,40 tUSDM.",
        signer: "Inquilino y Aire",
        tx: "701b3f0c204d3b7afe12b195ef2ba5a3c9f63fce17dbb03e67071f81a26e7199",
      },
      {
        title: "Paga la cuota 1",
        detail: "0,60 tUSDM de alquiler al fondo y 0,20 tUSDM de ahorro en escrow.",
        signer: "Inquilino",
        tx: "2b76dbf0e9f6c57d5ef349579e699d35e8d3ad4f018baad062ddd617c2cc2133",
      },
      {
        title: "Paga la cuota 2",
        detail: "El ahorro llega a la meta: 0,40 tUSDM.",
        signer: "Inquilino",
        tx: "722a2aa00ac53bfc20a45bf9dd0478a9adf8a7ff8b2cd52e2b616f6638461d94",
      },
      {
        title: "Cierre del contrato",
        detail: "El ahorro va al fondo como parte del pago y el contrato se cierra.",
        signer: "Inquilino y Aire",
        tx: "097f0a8cff182b98a2cff857a2663f880dd7fc01c1e870ce52f82a80f5d90a37",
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
