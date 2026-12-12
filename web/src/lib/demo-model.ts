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

/**
 * Labels the fund address's transactions, oldest first. Rent is a tx the fund shares with a lease
 * escrow; `mine` are the investor's own txs from this page. The rest are other deposits or exits.
 */
// ponytail: deposit vs withdraw is not told apart; read each tx's share mint/burn if that matters.
export function fundTimelineEntries(txHashes: string[], rent: Set<string>, mine: Set<string>): TimelineEntry[] {
  return txHashes.map((txHash, i) => {
    if (i === 0) return { label: "Fondo abierto", txHash };
    if (rent.has(txHash)) return { label: "Alquiler cobrado", txHash };
    if (mine.has(txHash)) return { label: "Tu inversión", txHash };
    return { label: "Inversión o retiro", txHash };
  });
}

export type Role = "inquilino" | "inversor";

/** Role from the `rol` query param; anything unknown shows the tenant. */
export function parseRole(raw: string | null): Role {
  return raw === "inversor" ? "inversor" : "inquilino";
}

/** Yield one rent payment adds to the fund. Installments are monthly, so annual is ×12 (no compounding). */
export function fundYield(rent: bigint, assets: bigint): { perInstallment: number; annual: number } | null {
  if (assets <= 0n) return null;
  const perInstallment = Number(rent) / Number(assets);
  return { perInstallment, annual: Math.round(perInstallment * 12 * 1e6) / 1e6 };
}

/** tUSDM per fund share; 1 before the first deposit (the first depositor buys at 1:1). */
export function sharePrice(assets: bigint, shares: bigint): number {
  return shares > 0n ? Number(assets) / Number(shares) : 1;
}
