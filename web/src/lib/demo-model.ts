// Pure view logic for the /demo page. No chain access, so it is unit-tested.

/** Installments still needed to reach the equity target, rounding a partial one up. */
export function installmentsLeft(v: { equity: bigint; target: bigint; share: bigint }): number {
  const missing = v.target - v.equity;
  if (missing <= 0n || v.share <= 0n) return 0;
  return Number((missing + v.share - 1n) / v.share);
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
