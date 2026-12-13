// Pure rules for the "Invertir" flow on the property cards. No chain access, so it is unit-tested.

import { payoutFor, requireSigner, sharesFor } from "aire-off-chain";
import { formatTusdm } from "./format.ts";
import type { Locale } from "./locale.ts";

/** What `held` shares are worth today; 0 for a wallet that holds none (payoutFor throws on 0). */
export function holdingValue(held: bigint, assets: bigint, shares: bigint): bigint {
  return held > 0n && held <= shares ? payoutFor(held, assets, shares) : 0n;
}

/** Shares a deposit would mint; 0 when nothing is typed or the fund cannot price it (sharesFor throws). */
export function mintPreview(amount: bigint | null, assets: bigint, shares: bigint): bigint {
  if (amount === null || amount <= 0n) return 0n;
  if (shares > 0n && assets === 0n) return 0n;
  return sharesFor(amount, assets, shares);
}

/** What the page knows about a pilot lease: undefined = loading, null = ended, string = read error. */
export type LeaseInfo = undefined | null | string | { treasury: string; equity: bigint; target: bigint };

export type Financing = { open: boolean; reason: string | null };

/** A property takes investment only while its lease is open, unmet, and pays its rent into the fund. */
export function financingStatus(
  lease: LeaseInfo,
  fundAddress: string | null,
  locale: Locale = "es",
): Financing {
  if (lease === undefined) {
    return {
      open: false,
      reason: locale === "en" ? "Reading contract on preprod…" : "Leyendo el contrato en preprod…",
    };
  }
  if (typeof lease === "string") {
    return {
      open: false,
      reason: locale === "en" ? "Could not read this property's contract." : "No pudimos leer el contrato de esta propiedad.",
    };
  }
  if (lease === null) {
    return {
      open: false,
      reason: locale === "en" ? "Financing closed: this lease has ended." : "Financiación cerrada: el contrato ya terminó.",
    };
  }
  if (fundAddress === null) {
    return {
      open: false,
      reason: locale === "en" ? "The fund is not configured." : "El fondo no está configurado.",
    };
  }
  if (lease.treasury !== fundAddress) {
    return {
      open: false,
      reason: locale === "en" ? "Rent from this lease does not go into the fund." : "El alquiler de este contrato no se paga al fondo.",
    };
  }
  if (lease.equity >= lease.target) {
    return {
      open: false,
      reason:
        locale === "en"
          ? "The tenant reached their target: this property no longer needs financing."
          : "El inquilino llegó a su meta: esta propiedad ya no necesita financiación.",
    };
  }
  return { open: true, reason: null };
}

/** Below this much tADA a transaction is likely to fail for lack of fees and min-UTxO. */
export const LOW_ADA = 2_000_000n;

export type InvestCheck = {
  /** The invest button may be pressed. */
  ok: boolean;
  /** Why not (shown next to the amount); null while nothing is typed. */
  message: string | null;
  /** Does not block, but the tenant should know. */
  warning: string | null;
};

/**
 * Can this wallet invest this amount? Amounts are base units of tUSDM.
 * `shares` is what the fund would mint for the deposit (0 means it is too small).
 */
export function checkInvestment(
  i: {
    amount: bigint | null;
    balance: bigint;
    ada: bigint;
    shares: bigint;
    /** Pilot whose tenant this wallet is (see tenantOf); a tenant does not invest in the fund. */
    tenantOf?: string | null;
  },
  locale: Locale = "es",
): InvestCheck {
  const warning = lowAdaWarning(i.ada, locale);
  if (i.tenantOf) {
    return {
      ok: false,
      message:
        locale === "en"
          ? `This wallet belongs to the tenant of ${i.tenantOf}: it cannot invest in the fund financing their home. Connect an investor wallet.`
          : `Esta wallet es la del inquilino de ${i.tenantOf}: no puede invertir en el fondo que financia su casa. Conectá la wallet de un inversor.`,
      warning: null,
    };
  }
  if (i.balance <= 0n) {
    return {
      ok: false,
      message: locale === "en" ? "This wallet has no tUSDM to invest." : "Esta wallet no tiene tUSDM para invertir.",
      warning,
    };
  }
  if (i.amount === null) return { ok: false, message: null, warning };
  if (i.amount > i.balance) {
    return {
      ok: false,
      message: locale === "en" ? "Insufficient funds: amount exceeds your tUSDM balance." : "No te alcanza: el monto supera tu saldo de tUSDM.",
      warning,
    };
  }
  if (i.shares <= 0n) {
    return {
      ok: false,
      message: locale === "en" ? "Amount too small: it wouldn't mint a fund share." : "Monto demasiado chico: no alcanzaría para una cuotaparte.",
      warning,
    };
  }
  return { ok: true, message: null, warning };
}

export type YieldRow = {
  name: string;
  status: "activo" | "terminado" | "fuera del fondo" | "leyendo" | "error";
  /** Rent this lease has paid so far; null when the lease ended and its state is gone from the chain. */
  rentCollected: bigint | null;
  /** Rent each new installment pays into the fund; 0 when it no longer does. */
  rentPerInstallment: bigint;
  /** The holder's part of that rent, by their share of the fund. */
  yourCut: bigint;
};

type YieldLease = undefined | null | string | { treasury: string; rent: bigint; rentTotal: bigint };

/** Which properties pay rent into the fund, and how much of each new installment reaches the holder. */
export function yieldSources(
  leases: { name: string; lease: YieldLease }[],
  fundAddress: string | null,
  position: { held: bigint; total: bigint },
): YieldRow[] {
  return leases.map(({ name, lease }) => {
    const none = { rentPerInstallment: 0n, yourCut: 0n };
    if (lease === undefined) return { name, status: "leyendo", rentCollected: null, ...none };
    if (typeof lease === "string") return { name, status: "error", rentCollected: null, ...none };
    if (lease === null) return { name, status: "terminado", rentCollected: null, ...none };
    if (lease.treasury !== fundAddress) return { name, status: "fuera del fondo", rentCollected: lease.rentTotal, ...none };
    const yourCut = position.total > 0n ? (lease.rent * position.held) / position.total : 0n;
    return { name, status: "activo", rentCollected: lease.rentTotal, rentPerInstallment: lease.rent, yourCut };
  });
}

/** Name of the lease whose resident holds this wallet's payment key, or null. Same key test the contract signs with. */
export function tenantOf(address: string, leases: { name: string; resident: string }[]): string | null {
  for (const l of leases) {
    try {
      requireSigner(l.resident, [address], "resident");
      return l.name;
    } catch {
      // not this lease's resident
    }
  }
  return null;
}

function lowAdaWarning(ada: bigint, locale: Locale = "es"): string | null {
  if (ada >= LOW_ADA) return null;
  return locale === "en"
    ? "Low tADA balance: network fees may not be covered."
    : "Tenés poco tADA: las comisiones de red pueden no alcanzar.";
}

/** Whether the tenant's wallet covers the next installment, checked before Lace is asked to sign. */
export function checkPayment(
  i: { tusdm: bigint; ada: bigint; installment: bigint },
  locale: Locale = "es",
): InvestCheck {
  const warning = lowAdaWarning(i.ada, locale);
  if (i.tusdm < i.installment) {
    return {
      ok: false,
      message:
        locale === "en"
          ? `Insufficient balance for this installment: you hold ${formatTusdm(i.tusdm, locale)} and the installment is ${formatTusdm(i.installment, locale)}.`
          : `No te alcanza para la cuota: tenés ${formatTusdm(i.tusdm, locale)} y la cuota es ${formatTusdm(i.installment, locale)}.`,
      warning,
    };
  }
  return { ok: true, message: null, warning };
}
