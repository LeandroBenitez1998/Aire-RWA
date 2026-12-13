import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("demo roles", { tags: ["demo"] }, () => {
  test("/demo is the investor platform, with no role switch", async ({ app, screen }) => {
    await app.open("/demo");
    await expect(screen.getByRole("heading", "Propiedades", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("button", "Portfolio")).toBeVisible();
    await expect(screen.getByRole("button", "Mi contrato")).toHaveCount(0);
    await expect(screen.getByRole("radio", "Inquilino")).toHaveCount(0);
  });

  test("the tenant reaches their contract from the investor platform", async ({ app, screen, browser }) => {
    await app.open("/demo");
    await screen.getByRole("link", "¿Sos inquilino? Entrá a tu contrato").tap();
    await expect(browser).toHaveURL("/inquilino");
    await expect(screen.getByRole("heading", "Mi contrato", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("button", "Portfolio")).toHaveCount(0);
  });

  test("old tenant links redirect to the tenant portal", async ({ app, screen }) => {
    await app.open("/demo?rol=inquilino");
    await expect(screen.getByRole("heading", "Mi contrato", { level: 1 })).toBeVisible();
  });
});

describe("investor fund", { tags: ["demo", "fund"] }, () => {
  test("shows the live fund or says it is not configured", async ({ app, screen }) => {
    await app.open("/demo");
    await screen.getByRole("button", "Portfolio").tap();
    await expect(screen.getByText(/Rendimiento de referencia|El fondo no está configurado/)).toBeVisible({
      timeout: 30_000,
    });
  });
});

describe("pilot properties", { tags: ["demo"] }, () => {
  test("the investor opens a pilot and sees its contract inside the gallery", async ({ app, screen }) => {
    await app.open("/demo");
    await expect(screen.getByRole("heading", "Propiedades", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("button", /Open Depto Piloto 2/)).toBeVisible();
    await screen.getByRole("button", /Open Depto Piloto 1/).tap();
    // Stepping past the last photo loops instead of closing the property.
    for (let i = 0; i < 5; i++) await screen.getByRole("button", "Next photo").tap();
    await expect(screen.getByRole("region", "Depto Piloto 1 · Caballito")).toBeVisible();
    // The data panel opens on arrival: no tap needed to see the property's numbers.
    // Live lease data needs the chain proxy key, absent in CI; the panel content itself must open.
    await expect(screen.getByText("2 ambientes, 45 m², balcón, terraza y cochera")).toBeVisible();
    // The invest button lives inside the open pilot; it enables only while the lease takes financing.
    await expect(screen.getByRole("button", "Invertir")).toBeVisible();
    await screen.getByRole("button", "Ver fotos completas").tap();
    await expect(screen.getByRole("dialog", "Fotos de Depto Piloto 1")).toBeVisible();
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
    await app.open("/demo");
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
