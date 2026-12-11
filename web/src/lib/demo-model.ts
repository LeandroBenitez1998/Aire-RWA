// Pure view logic for the /demo page. No chain access, so it is unit-tested.

/** Installments still needed to reach the equity target, rounding a partial one up. */
export function installmentsLeft(v: { equity: bigint; target: bigint; share: bigint }): number {
  const missing = v.target - v.equity;
  if (missing <= 0n || v.share <= 0n) return 0;
  return Number((missing + v.share - 1n) / v.share);
}

/** Tenant-facing line for the installments still needed. */
export function installmentsLeftText(n: number): string {
  if (n <= 0) return "Llegaste a la meta de participación.";
  if (n === 1) return "Te falta 1 cuota para llegar a la meta de participación.";
  return `Te faltan ${n} cuotas para llegar a la meta de participación.`;
}

/** Percent of each installment that goes to the tenant's savings (0–100). */
export function splitPercent(v: { share: bigint; installment: bigint }): number {
  if (v.installment <= 0n) return 0;
  return Number((v.share * 100n) / v.installment);
}

export type TimelineEntry = { label: string; txHash: string };
export type LeaseEnd = "exit" | "complete" | "closed" | null;

const END_LABEL = {
  exit: "Salida del inquilino",
  complete: "Contrato completado",
  closed: "Contrato cerrado",
} as const;

/**
 * Labels the escrow address's transactions, oldest first: the open, one entry
 * per installment, and the closing transaction when the lease has ended.
 */
export function timelineEntries(txHashes: string[], ended: LeaseEnd): TimelineEntry[] {
  return txHashes.map((txHash, i) => {
    if (i === 0) return { label: "Contrato abierto", txHash };
    if (ended !== null && i === txHashes.length - 1) return { label: END_LABEL[ended], txHash };
    return { label: `Cuota ${i}`, txHash };
  });
}
