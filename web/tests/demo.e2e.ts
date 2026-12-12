import { describe, test } from "@e2e-dev/web";
import { expect } from "e2e";

describe("demo roles", { tags: ["demo"] }, () => {
  test("defaults to the tenant role", async ({ app, screen }) => {
    await app.open("/demo");
    await expect(screen.getByRole("radio", "Inquilino", { checked: true })).toBeVisible();
    await expect(screen.getByRole("heading", "Mi contrato", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("button", "Invertí desde poco")).toHaveCount(0);
  });

  test("reads the investor role from the URL", async ({ app, screen }) => {
    await app.open("/demo?rol=inversor");
    await expect(screen.getByRole("radio", "Inversor", { checked: true })).toBeVisible();
    await expect(screen.getByRole("button", "Invertí desde poco")).toBeVisible();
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
    await screen.getByRole("button", "Invertí desde poco").tap();
    await expect(screen.getByText(/Rendimiento de referencia|El fondo no está configurado/)).toBeVisible({
      timeout: 30_000,
    });
  });
});

describe("pilot properties", { tags: ["demo"] }, () => {
  test("the investor lands on the two pilots with their example photos", async ({ app, screen }) => {
    await app.open("/demo?rol=inversor");
    await expect(screen.getByRole("heading", "Propiedades", { level: 1 })).toBeVisible();
    await expect(screen.getByRole("heading", "Piloto 1", { level: 2 })).toBeVisible();
    await expect(screen.getByRole("heading", "Piloto 2", { level: 2 })).toBeVisible();
    await expect(screen.getByText("Foto de ejemplo")).toHaveCount(2);
    await expect(screen.getByText("Cuotas pagadas")).toHaveCount(2, { timeout: 30_000 });
  });
});

describe("chain proxy", { tags: ["security"] }, () => {
  test("refuses endpoints outside the allowlist", async ({ app, screen }) => {
    await app.open("/api/chain/accounts/stake_test1x");
    await expect(screen.getByText(/endpoint not allowed/)).toBeVisible();
  });
});
