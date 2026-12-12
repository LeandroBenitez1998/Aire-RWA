import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("demo roles", { tags: ["demo"] }, () => {
  test("defaults to the tenant role", async ({ app, screen }) => {
    await app.open("/demo");
    await expect(screen.getByRole("radio", "Inquilino", { checked: true })).toBeVisible();
    await expect(screen.getByRole("heading", "Mi contrato", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("button", "Portfolio")).toHaveCount(0);
  });

  test("reads the investor role from the URL", async ({ app, screen }) => {
    await app.open("/demo?rol=inversor");
    await expect(screen.getByRole("radio", "Inversor", { checked: true })).toBeVisible();
    await expect(screen.getByRole("button", "Portfolio")).toBeVisible();
  });

  test("falls back to the tenant role on an unknown value", async ({ app, screen }) => {
    await app.open("/demo?rol=admin");
    await expect(screen.getByRole("radio", "Inquilino", { checked: true })).toBeVisible();
  });

  test("switching role updates the URL", async ({ app, screen, browser }) => {
    await app.open("/demo");
    await screen.getByRole("radio", "Inversor").tap();
    await expect(browser).toHaveURL("/demo?rol=inversor");
    await screen.getByRole("radio", "Inquilino").tap();
    await expect(browser).toHaveURL("/demo?rol=inquilino");
  });
});

describe("investor fund", { tags: ["demo", "fund"] }, () => {
  test("shows the live fund or says it is not configured", async ({ app, screen }) => {
    await app.open("/demo?rol=inversor");
    await screen.getByRole("button", "Portfolio").tap();
    await expect(screen.getByText(/Rendimiento de referencia|El fondo no está configurado/)).toBeVisible({
      timeout: 30_000,
    });
  });
});

describe("pilot properties", { tags: ["demo"] }, () => {
  test("the investor opens a pilot and sees its contract inside the gallery", async ({ app, screen }) => {
    await app.open("/demo?rol=inversor");
    await expect(screen.getByRole("heading", "Propiedades", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("button", /Open Piloto 2/)).toBeVisible();
    await screen.getByRole("button", /Open Piloto 1/).tap();
    // Stepping past the last photo loops instead of closing the property.
    for (let i = 0; i < 5; i++) await screen.getByRole("button", "Next photo").tap();
    await expect(screen.getByRole("region", "Piloto 1 · Zona oeste, GBA")).toBeVisible();
    await screen.getByText("Datos y contrato").tap();
    // Live lease data needs the chain proxy key, absent in CI; the panel content itself must open.
    await expect(screen.getByText("2 ambientes, 45 m², balcón, terraza y cochera")).toBeVisible();
    // The invest button lives inside the open pilot; it enables only while the lease takes financing.
    await expect(screen.getByRole("button", "Invertir")).toBeVisible();
    await screen.getByRole("button", "Ver fotos completas").tap();
    await expect(screen.getByRole("dialog", "Fotos de Piloto 1")).toBeVisible();
  });
});

describe("chain proxy", { tags: ["security"] }, () => {
  test("refuses endpoints outside the allowlist", async ({ app, screen }) => {
    await app.open("/api/chain/accounts/stake_test1x");
    await expect(screen.getByText(/endpoint not allowed/)).toBeVisible();
  });
});

describe("journeys", { tags: ["demo", "journeys"] }, () => {
  test("shows the three end-to-end journeys with their steps", async ({ app, screen }) => {
    await app.open("/demo?rol=inversor");
    await screen.getByRole("button", "Recorridos").tap();
    await expect(screen.getByRole("heading", "Recorridos", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("region", "Inversor: invierte y retira")).toBeVisible();
    await expect(screen.getByRole("region", "Inquilino: de la cuota a la llave")).toBeVisible();
    await expect(screen.getByRole("region", "Inquilino: deja de pagar")).toBeVisible();
    await expect(screen.getByText("Retira 2 cuotapartes")).toBeVisible();
    await expect(screen.getByText("Aire pausa el protocolo")).toBeVisible();
    await expect(screen.getByText("Entrega de llave y escritura")).toBeVisible();
    await expect(screen.getByText("Cierre por impago")).toBeVisible();
  });
});
