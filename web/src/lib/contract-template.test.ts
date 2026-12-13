import { test } from "node:test";
import assert from "node:assert/strict";
import { BLANK, contractSections } from "./contract-template.ts";

const all = (t = {}) => contractSections(t).flatMap((s) => [s.title, ...s.paragraphs]).join("\n");

test("clauses are present, in order, with unique ids", () => {
  const sections = contractSections();
  assert.equal(sections[0].title, "PRIMERA — PARTES");
  assert.equal(new Set(sections.map((s) => s.id)).size, sections.length);
  const ordinals = ["PRIMERA", "SEGUNDA", "TERCERA", "CUARTA", "QUINTA", "SEXTA", "SÉPTIMA", "OCTAVA", "NOVENA", "DÉCIMA"];
  ordinals.forEach((o, i) => assert.ok(sections[i].title.startsWith(o), `${o} at position ${i}`));
});

test("without a lease the on-chain figures are blanks", () => {
  const text = all();
  assert.ok(text.includes(`La cuota se fija en ${BLANK} cada 30 días`));
  assert.ok(text.includes(`meta de participación ${BLANK}`));
});

test("on-chain figures are filled into the clauses", () => {
  const text = all({
    installment: "1,00 tUSDM",
    rent: "0,75 tUSDM",
    equity: "0,25 tUSDM",
    equityPercent: 25,
    target: "6,00 tUSDM",
    installmentsToTarget: 24,
    escrowAddress: "addr_test1wqee",
    residentAddress: "addr_test1qp7g",
  });
  assert.ok(text.includes("La cuota se fija en 1,00 tUSDM"));
  assert.ok(text.includes("0,75 tUSDM es alquiler"));
  assert.ok(text.includes("0,25 tUSDM (25% de la cuota)"));
  assert.ok(text.includes("meta de participación 6,00 tUSDM, que se alcanza con 24 cuotas"));
  assert.ok(text.includes("addr_test1wqee"));
  assert.ok(text.includes("addr_test1qp7g"));
});

test("the tenant's exit rights match the lease validator", () => {
  const text = all();
  assert.ok(text.includes("100% del ahorro"));
  assert.ok(text.includes("aunque el protocolo esté en pausa"));
  assert.ok(text.includes("No se aplica ninguna penalidad"));
  assert.ok(text.includes("se devuelve íntegro al/a la Locatario/a"));
});
