// The three end-to-end journeys, run on Cardano preprod and recorded in docs/preprod.md.
// Investor and keys run on the current scripts; the default journey ran on the previous lease script.
// ponytail: static list of real tx hashes; a live chain read adds nothing for a finished story.

import type { Locale } from "./locale.ts";

export type JourneyStep = {
  title: string;
  detail: string;
  /** Who signs the transaction. */
  signer: string;
  /** Preprod transaction hash; absent for steps that happen off-chain or are a missed deadline. */
  tx?: string;
};

export type Journey = { id: string; title: string; lead: string; steps: JourneyStep[] };

const JOURNEYS_ES: Journey[] = [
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

const JOURNEYS_EN: Journey[] = [
  {
    id: "inversor",
    title: "Investor: invest & withdraw",
    lead: "Deposits tUSDM into the Aire Fund, rent raises each share's value, and withdraws anytime.",
    steps: [
      {
        title: "Deposits 5 tUSDM",
        detail: "Receives 5 fund shares at 1.00 tUSDM each.",
        signer: "Investor",
        tx: "6900474cc0d9d1534787e1635fb831d1c7ba578319af9239ea08063f7fcfae1a",
      },
      {
        title: "Rent flows into the fund",
        detail: "In the same transaction as the installment, the fund grows by 0.75 tUSDM. Share price rises to 1.15.",
        signer: "Tenant",
        tx: "fcd8f2a53c28558d37d41181700af023c2cd97cc228ed2765413d0900ac73a83",
      },
      {
        title: "Withdraws 2 shares",
        detail: "With shares at 1.30 tUSDM, burns them and receives 2.60 tUSDM. No lockup period.",
        signer: "Investor",
        tx: "61940c5c9bf325fe85aab9f8c39aed4b36333cf06959b77c16d6fdc83bd06024",
      },
      {
        title: "Another investor enters",
        detail: "Deposits 5 tUSDM at that day's price of 1.4667 tUSDM: receives 3.41 shares.",
        signer: "Investor 2",
        tx: "ec595c441845d15a5416df2d9396a6271c8e182a66f12c4a7b70d7b6488a8984",
      },
    ],
  },
  {
    id: "llave",
    title: "Tenant: from rent to keys",
    lead: "Each installment combines rent plus savings. On reaching the target, the lease closes and keys are handed over.",
    steps: [
      {
        title: "Signs the lease",
        detail: "1 tUSDM installment: 25% goes to savings. Savings target: 0.50 tUSDM.",
        signer: "Tenant & Aire",
        tx: "41888dab052cceb7d9b54f0ee6ba14e8f91991d2c9abb975a3759905b597650f",
      },
      {
        title: "Pays installment 1",
        detail: "0.75 tUSDM rent goes to the fund and 0.25 tUSDM savings locks in escrow in one transaction.",
        signer: "Tenant",
        tx: "fcd8f2a53c28558d37d41181700af023c2cd97cc228ed2765413d0900ac73a83",
      },
      {
        title: "Aire pauses the protocol",
        detail: "While paused, the contract rejects new payments and deposits. Exiting with savings remains allowed.",
        signer: "Aire",
        tx: "4c05eb58236adeea93fd481048bd9a2d93d213c272780ba7428ece59835d8bbf",
      },
      {
        title: "Pays installment 2",
        detail: "Protocol unpaused. Savings reach the 0.50 tUSDM target.",
        signer: "Tenant",
        tx: "4d6ca840dc18236997e28ee51bf001c1ee81626d25f69771d176f8c4537d0d28",
      },
      {
        title: "Lease completion",
        detail: "Escrowed savings transfer to the fund toward the down payment and the lease closes.",
        signer: "Tenant & Aire",
        tx: "9e327c14a8454f588f07268aaa10d5962b418aefe7cc1b818ed8af9698c52b34",
      },
      {
        title: "Keys & deed transfer",
        detail: "Off-chain: Aire transfers the home's deed into the tenant's name.",
        signer: "Aire",
      },
    ],
  },
  {
    id: "impago",
    title: "Tenant: stops paying",
    lead: "If an installment goes unpaid past due, Aire closes the lease and all savings return to the tenant. Funds never get stuck.",
    steps: [
      {
        title: "Signs the lease",
        detail: "0.80 tUSDM installment. For the demo, each due window is 10 minutes.",
        signer: "Tenant & Aire",
        tx: "be0d09604754729affba5f230b4a98f0607a03c5bf0d5e7ebd97f7b47ef73ad7",
      },
      {
        title: "Pays installment 1",
        detail: "0.60 tUSDM rent to the fund and 0.20 tUSDM savings locked in escrow.",
        signer: "Tenant",
        tx: "60754efb196d7c74719097c791b7592153975320e7c8f79d8d15f59a085d2acc",
      },
      {
        title: "Installment 2 passes unpaid",
        detail: "Before the due time, the contract rejects default closure.",
        signer: "—",
      },
      {
        title: "Default closure",
        detail: "Aire closes the lease and the 0.20 tUSDM in savings returns to the tenant.",
        signer: "Aire",
        tx: "3cb2b348f6bcdf9c64de9ac740be4beb1e79882d80e3ce1b6be330b19adf0bfb",
      },
    ],
  },
];

export const JOURNEYS: Journey[] = JOURNEYS_ES;

export function journeysFor(locale: Locale = "es"): Journey[] {
  return locale === "en" ? JOURNEYS_EN : JOURNEYS_ES;
}
