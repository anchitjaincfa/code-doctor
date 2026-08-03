import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const publicRoutes = [
  "/",
  "/check",
  "/tour",
  "/methodology",
  "/pricing",
  "/security",
  "/privacy",
  "/terms",
  "/verify",
  "/lab",
] as const;

async function expectNoDocumentOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
}

test("home exposes the primary release navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Know what the outside can see.");
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Footer navigation" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Terms", exact: true })).toBeVisible();
});

test("illustrative tour is watermarked and has no export affordance", async ({ page }) => {
  await page.goto("/tour");
  const cards = page.locator(".tour-card");
  const cardCount = await cards.count();
  expect(cardCount).toBeGreaterThan(0);
  for (let index = 0; index < cardCount; index += 1) {
    await expect(cards.nth(index)).toContainText("Illustrative tour · not a live result");
  }
  await expect(page.getByRole("button", { name: /export|download|share/i })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /export|download|share/i })).toHaveCount(0);
});

test("verifier rejects invalid JSON and preserves the four-dimension contract", async ({ page }) => {
  await page.goto("/verify");
  await page.getByLabel("Signed Code Doctor record").fill("not-json");
  await page.getByRole("button", { name: "Verify record" }).click();
  await expect(page.locator(".form-error[role=\"alert\"]")).toHaveText("The record must be valid JSON before it can be verified.");

  for (const heading of ["Structure & digest", "Signature & key", "Freshness", "Authorization"]) {
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
  }
  await expect(page.getByText("No overall safety verdict is calculated.")).toBeVisible();
});

test("desktop public shell has no horizontal overflow", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "desktop-only release assertion");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expectNoDocumentOverflow(page);
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
});

test("all navigation links remain visible and reachable at 320px", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only release assertion");
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/");
  await expectNoDocumentOverflow(page);

  const navigationLinks = page.locator("header nav a, header a.header-action, footer nav a");
  const linkCount = await navigationLinks.count();
  expect(linkCount).toBeGreaterThan(0);
  const internalRoutes = new Set<string>();

  for (let index = 0; index < linkCount; index += 1) {
    const link = navigationLinks.nth(index);
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box, `navigation link ${index} has no rendered box`).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(320);
    const href = await link.getAttribute("href");
    expect(href).toBeTruthy();
    if (href?.startsWith("/")) internalRoutes.add(href);
  }

  for (const route of internalRoutes) {
    const response = await page.request.get(route);
    expect(response.status(), `${route} should be reachable`).toBeLessThan(400);
  }
});

test("public pages have no serious or critical axe findings", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one deterministic accessibility pass is sufficient");

  for (const route of publicRoutes) {
    await page.goto(route);
    const analysis = await new AxeBuilder({ page }).analyze();
    const blocking = analysis.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );
    expect.soft(blocking, `${route}: ${JSON.stringify(blocking, null, 2)}`).toEqual([]);
  }
});
