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
