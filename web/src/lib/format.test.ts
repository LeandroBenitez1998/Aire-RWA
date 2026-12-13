import { test } from "node:test";
import assert from "node:assert/strict";
import { chainStatusMessage, formatTusdm, friendlyError, parseTusdm, scanUrl, shortAddress } from "./format.ts";

test("formatTusdm shows base units as tUSDM with two decimals", () => {
  assert.equal(formatTusdm(10_000_000n), "10,00 tUSDM");
  assert.equal(formatTusdm(2_500_000n), "2,50 tUSDM");
  assert.equal(formatTusdm(0n), "0,00 tUSDM");
});

test("friendlyError maps known failures to Spanish guidance", () => {
  assert.equal(
    friendlyError(new Error('spend "lease": script evaluation failed: Spend[0] failed: Error evaluated')),
    "El protocolo está en pausa o el pago no cumple las reglas del contrato.",
  );
  assert.equal(
    friendlyError(new Error("Equity target reached: complete the lease instead of paying")),
    "Ya alcanzaste la meta: el contrato se completa, no se paga más.",
  );
  assert.equal(
    friendlyError(new Error("La wallet del inquilino must sign, but no signing wallet holds the payment key of addr")),
    "Esta wallet no es la del inquilino del contrato.",
  );
  assert.equal(
    friendlyError(new Error("No Collateral found")),
    "Configurá el colateral en Lace (Configuración → Colateral) y probá de nuevo.",
  );
  assert.equal(
    friendlyError(new Error('spend "lease": script evaluation failed: Spend[1] failed: Error evaluated')),
    "El protocolo está en pausa o el pago no cumple las reglas del contrato.",
  );
  assert.equal(friendlyError(new Error("something else")), "something else");
  assert.equal(friendlyError("plain"), "plain");
});

test("chainStatusMessage explains proxy and upstream failures", () => {
  assert.equal(chainStatusMessage(200, "{}"), null);
  assert.equal(
    chainStatusMessage(500, '{"error":"DEMETER_API_KEY not configured"}'),
    "El servidor no tiene configurada la conexión a Cardano (DEMETER_API_KEY en web/.env.local).",
  );
  assert.equal(
    chainStatusMessage(429, "Too Many Requests"),
    "Demasiadas consultas a la blockchain. Esperá unos segundos y recargá.",
  );
  assert.equal(chainStatusMessage(502, "bad gateway"), "No pudimos leer la blockchain (HTTP 502).");
});

test("scanUrl links preprod Cardanoscan pages", () => {
  assert.equal(scanUrl("address", "addr_test1x"), "https://preprod.cardanoscan.io/address/addr_test1x");
  assert.equal(scanUrl("transaction", "ab12"), "https://preprod.cardanoscan.io/transaction/ab12");
  assert.equal(scanUrl("token", "ff00"), "https://preprod.cardanoscan.io/token/ff00");
});

test("shortAddress keeps the head and tail", () => {
  assert.equal(shortAddress("addr_test1qp7geqhelcswnkf0t4wr988q40cug"), "addr_test1qp7g…88q40cug");
});

test("parseTusdm reads a typed amount as base units, comma or dot", () => {
  assert.equal(parseTusdm("10"), 10_000_000n);
  assert.equal(parseTusdm("0,5"), 500_000n);
  assert.equal(parseTusdm(" 1.25 "), 1_250_000n);
});

test("parseTusdm rejects empty, negative, zero and over-precise amounts", () => {
  for (const bad of ["", "abc", "-1", "0", "1,2345678", "1e3"]) assert.equal(parseTusdm(bad), null, bad);
});

test("friendlyError explains missing funds and a declined signature", () => {
  const coded = (code: string, message: string) => Object.assign(new Error(message), { code });
  assert.equal(
    friendlyError(coded("INSUFFICIENT_FUNDS", "need 1000000 of tUSDM")),
    "No te alcanza el saldo: necesitás más tUSDM, o tADA para las comisiones de red.",
  );
  assert.equal(
    friendlyError(coded("SIGN_DECLINED", "user declined")),
    "Cancelaste la firma en Lace: no se envió nada.",
  );
  assert.equal(
    friendlyError(coded("INSUFFICIENT_COLLATERAL", "collateral short")),
    "Configurá el colateral en Lace (Configuración → Colateral) y probá de nuevo.",
  );
  // CIP-30 wallets reject with a plain object, not an Error.
  assert.equal(friendlyError({ code: 2, info: "user declined to sign tx" }), "Cancelaste la firma en Lace: no se envió nada.");
  assert.equal(friendlyError({ code: -1, info: "Something odd" }), "Something odd");
});
