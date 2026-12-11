import { test } from "node:test";
import assert from "node:assert/strict";
import { chainStatusMessage, formatTusdm, friendlyError } from "./format.ts";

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
