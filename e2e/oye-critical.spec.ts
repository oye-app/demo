import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/empresas",
  "/bienvenida",
  "/privacidad",
  "/terminos",
  "/recomendar",
] as const;

const DEFAULT_ORIGIN = "http://127.0.0.1:4173";

function trackRuntimeHealth(page: Page, baseURL: string | undefined) {
  const targetOrigin = new URL(baseURL || DEFAULT_ORIGIN).origin;
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 500 && res.url().startsWith(targetOrigin)) {
      serverErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  return { consoleErrors, pageErrors, serverErrors };
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${label}: horizontal overflow detected (scrollWidth=${metrics.scrollWidth}, innerWidth=${metrics.innerWidth})`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function loginDemoRole(
  page: Page,
  context: BrowserContext,
  rolePattern: RegExp,
  expectedPathnames: readonly string[],
) {
  await context.clearCookies();
  const res = await page.goto("/bienvenida?paso=acceso", { waitUntil: "domcontentloaded" });
  expect(res?.status(), "Unexpected HTTP status on /bienvenida?paso=acceso").toBeLessThan(400);

  const skipBtn = page.getByRole("button", { name: /Saltar/i });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
  }

  const roleButton = page.getByRole("button", { name: rolePattern }).first();
  await expect(roleButton).toBeVisible({ timeout: 20_000 });
  await roleButton.click();

  await page.waitForURL((url) => expectedPathnames.includes(url.pathname), { timeout: 25_000 });
}

test.describe("OYE Real Chrome E2E · Layout, A11y & Role Journeys", () => {
  test("public routes load cleanly with zero horizontal overflow or console/5xx errors", async ({
    page,
    baseURL,
  }) => {
    const health = trackRuntimeHealth(page, baseURL);

    for (const route of PUBLIC_ROUTES) {
      const response = await page.goto(route, { waitUntil: "load" });
      expect(response?.status(), `Unexpected HTTP status on ${route}`).toBeLessThan(400);
      await expect(page.locator("h1").first()).toBeVisible();
      await assertNoHorizontalOverflow(page, route);
    }

    const manifestRes = await page.request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as { orientation?: string; display?: string };
    expect(manifest.display).toBe("standalone");
    expect(manifest.orientation).toBe("any");

    expect(health.pageErrors, `Page errors: ${health.pageErrors.join(" | ")}`).toEqual([]);
    expect(health.serverErrors, `Server 5xx errors: ${health.serverErrors.join(" | ")}`).toEqual(
      [],
    );
    expect(health.consoleErrors, `Console errors: ${health.consoleErrors.join(" | ")}`).toEqual([]);
  });

  test("/empresas ROI simulator presets and sandbox tabs work cleanly without overflow", async ({
    page,
    baseURL,
  }) => {
    const health = trackRuntimeHealth(page, baseURL);

    const res = await page.goto("/empresas", { waitUntil: "load" });
    expect(res?.status(), "Unexpected HTTP status on /empresas").toBeLessThan(400);
    await expect(
      page.getByRole("heading", { name: /La IA llama cada día\. El humano acude/i }),
    ).toBeVisible();
    await expect(page.getByText(/Consumo real medido en producción/i)).toBeVisible();

    await page.getByRole("button", { name: /Ayuntamiento \/ Distrito/i }).click();
    await expect(page.getByLabel(/Mayores en seguimiento diario/i)).toHaveValue("250");
    await expect(page.getByLabel(/Líneas en España \/ EEE/i)).toHaveValue("95");

    await page.getByRole("button", { name: /Entrante 24\/7/i }).click();
    await expect(page.getByText(/Contrato Entrante 24\/7/i)).toBeVisible();
    await page.getByRole("button", { name: /Simular respuesta Sandbox/i }).click();
    await expect(page.getByText(/Identificado: Carmen \(Demo Sandbox\)/i)).toBeVisible();

    await page.getByRole("button", { name: /Urgencia Intra-Llamada/i }).click();
    await expect(page.getByText(/Contrato Urgencia Intra-Llamada/i)).toBeVisible();
    await page.getByRole("button", { name: /Simular respuesta Sandbox/i }).click();
    await expect(page.getByText(/Simulación segura \(dry_run\)/i)).toBeVisible();

    await assertNoHorizontalOverflow(page, "/empresas after interactions");
    expect(health.pageErrors).toEqual([]);
    expect(health.serverErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test("one-tap Familia demo login works end-to-end and lands on home without overflow", async ({
    page,
    context,
    baseURL,
  }) => {
    const health = trackRuntimeHealth(page, baseURL);
    await loginDemoRole(page, context, /Familia/i, ["/"]);

    await expect(page.getByRole("heading", { name: /Mis personas/i })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/No se pudieron cargar las personas/i)).toHaveCount(0);
    await assertNoHorizontalOverflow(page, "Authenticated Familia /");
    expect(health.pageErrors).toEqual([]);
    expect(health.serverErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test("one-tap ONG demo login lands in /consola with operational triage and zero overflow", async ({
    page,
    context,
    baseURL,
  }) => {
    const health = trackRuntimeHealth(page, baseURL);
    await loginDemoRole(page, context, /ONG/i, ["/", "/consola"]);

    if (new URL(page.url()).pathname !== "/consola") {
      const consolaRes = await page.goto("/consola", { waitUntil: "load" });
      expect(consolaRes?.status(), "Unexpected HTTP status on /consola").toBeLessThan(400);
    }

    await expect(page.getByText(/Filtro IA Activo:/i)).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/No se pudo cargar el censo operativo/i)).toHaveCount(0);
    await assertNoHorizontalOverflow(page, "Authenticated ONG /consola");
    expect(health.pageErrors).toEqual([]);
    expect(health.serverErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });

  test("one-tap Voluntario demo login lands in home with neighborhood queue and zero overflow", async ({
    page,
    context,
    baseURL,
  }) => {
    const health = trackRuntimeHealth(page, baseURL);
    await loginDemoRole(page, context, /Voluntario/i, ["/"]);

    await expect(page.getByRole("heading", { name: /^Personas$/i })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole("button", { name: /Avisos para ti/i })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/No se pudieron cargar las personas/i)).toHaveCount(0);
    await assertNoHorizontalOverflow(page, "Authenticated Voluntario /");
    expect(health.pageErrors).toEqual([]);
    expect(health.serverErrors).toEqual([]);
    expect(health.consoleErrors).toEqual([]);
  });
});
