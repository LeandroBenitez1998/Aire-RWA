// Display helpers for the lease demo. Pure: safe to import anywhere.

import type { Locale } from "./locale.ts";

/** tUSDM has 6 decimals; shown with two, decimal comma in Spanish or dot in English. */
export function formatTusdm(base: bigint, locale: Locale = "es"): string {
  const cents = base / 10_000n;
  const units = cents / 100n;
  const frac = (cents % 100n).toString().padStart(2, "0");
  const sep = locale === "en" ? "." : ",";
  return `${units}${sep}${frac} tUSDM`;
}

const MESSAGES_ES: Array<[RegExp, string]> = [
  [/spend "lease".*failed|Spend\[\d+\] failed/, "El protocolo está en pausa o el pago no cumple las reglas del contrato."],
  [/Equity target reached/, "Ya alcanzaste la meta: el contrato se completa, no se paga más."],
  [/must sign/, "Esta wallet no es la del inquilino del contrato."],
  [/collateral/i, "Configurá el colateral en Lace (Configuración → Colateral) y probá de nuevo."],
];

const MESSAGES_EN: Array<[RegExp, string]> = [
  [/spend "lease".*failed|Spend\[\d+\] failed/, "The protocol is paused or the payment doesn't match the contract rules."],
  [/Equity target reached/, "Target reached: the lease is ready to complete, no more payments are needed."],
  [/must sign/, "This wallet is not the tenant on this lease."],
  [/collateral/i, "Set collateral in Lace (Settings → Collateral) and try again."],
];

const DECLINED_ES = "Cancelaste la firma en Lace: no se envió nada.";
const DECLINED_EN = "You cancelled signing in Lace: nothing was submitted.";

const BY_CODE_ES: Record<string, string> = {
  INSUFFICIENT_FUNDS: "No te alcanza el saldo: necesitás más tUSDM, o tADA para las comisiones de red.",
  INSUFFICIENT_COLLATERAL: "Configurá el colateral en Lace (Configuración → Colateral) y probá de nuevo.",
  SIGN_DECLINED: DECLINED_ES,
  "2": DECLINED_ES,
};

const BY_CODE_EN: Record<string, string> = {
  INSUFFICIENT_FUNDS: "Insufficient balance: you need more tUSDM, or tADA for network fees.",
  INSUFFICIENT_COLLATERAL: "Set collateral in Lace (Settings → Collateral) and try again.",
  SIGN_DECLINED: DECLINED_EN,
  "2": DECLINED_EN,
};

/** A message a user can act on, or the original error text. */
export function friendlyError(err: unknown, locale: Locale = "es"): string {
  // CIP-30 wallets reject with a plain `{ code, info }` object, not an Error.
  const e = (typeof err === "object" && err !== null ? err : {}) as { code?: unknown; info?: unknown };
  const byCodeMap = locale === "en" ? BY_CODE_EN : BY_CODE_ES;
  const byCode = e.code !== undefined ? byCodeMap[String(e.code)] : undefined;
  if (byCode) return byCode;
  const text = err instanceof Error ? err.message : typeof e.info === "string" ? e.info : String(err);
  const messages = locale === "en" ? MESSAGES_EN : MESSAGES_ES;
  return messages.find(([pattern]) => pattern.test(text))?.[1] ?? text;
}

/** Why a /api/chain probe failed, or null when it answered 2xx. */
export function chainStatusMessage(status: number, body: string, locale: Locale = "es"): string | null {
  if (status >= 200 && status < 300) return null;
  if (body.includes("DEMETER_API_KEY")) {
    return locale === "en"
      ? "The server is missing its Cardano connection key (DEMETER_API_KEY in web/.env.local)."
      : "El servidor no tiene configurada la conexión a Cardano (DEMETER_API_KEY en web/.env.local).";
  }
  if (status === 429) {
    return locale === "en"
      ? "Too many blockchain requests. Wait a few seconds and reload."
      : "Demasiadas consultas a la blockchain. Esperá unos segundos y recargá.";
  }
  return locale === "en"
    ? `Could not read the blockchain (HTTP ${status}).`
    : `No pudimos leer la blockchain (HTTP ${status}).`;
}

const CARDANOSCAN = "https://preprod.cardanoscan.io";

/** Link to a preprod Cardanoscan page. */
export function scanUrl(kind: "address" | "transaction" | "token", id: string): string {
  return `${CARDANOSCAN}/${kind}/${id}`;
}

/** Bech32 address shortened to its first 14 and last 8 characters. */
export function shortAddress(addr: string): string {
  return `${addr.slice(0, 14)}…${addr.slice(-8)}`;
}

/** A typed tUSDM amount ("10", "0,5", "1.25") in base units; null unless positive with at most 6 decimals. */
export function parseTusdm(text: string): bigint | null {
  const match = /^(\d+)(?:[.,](\d{1,6}))?$/.exec(text.trim());
  if (match === null) return null;
  const base = BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? "").padEnd(6, "0"));
  return base > 0n ? base : null;
}
