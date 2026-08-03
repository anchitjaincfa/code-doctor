import { expect, test } from "@playwright/test";

test("pasted response reaches the real analyzer and renders bounded evidence", async ({ page }) => {
  await page.goto("/check");
  await page.getByLabel("Source URL (optional)").fill("https://playwright.invalid/");
  await page.getByLabel(/Raw HTTP status/i).fill(
    "HTTP/1.1 200 OK\nContent-Type: text/html\nX-Content-Type-Options: nosniff\n\n<html><title>Playwright</title></html>",
  );
  await page.getByRole("button", { name: "Analyze supplied response" }).click();

  await expect(page.getByText("Current-session observation · real evidence")).toBeVisible();
  await expect(page.getByRole("heading", { name: "High-consequence unknowns and inconclusive checks" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What the response checks returned" })).toBeVisible();
  await expect(page.getByText("v1.0", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/not a certification or penetration test/i)).toBeVisible();
});

test("320px navigation exposes every primary destination and CTA", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto("/");
  const primaryNavigation = page.getByRole("navigation", { name: "Primary navigation" });
  for (const name of ["Check", "Methodology", "Pricing", "Security", "Verify", "Begin a check"]) {
    await expect(primaryNavigation.getByRole("link", { name, exact: true })).toBeVisible();
  }
  const width = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth }));
  expect(width.document).toBeLessThanOrEqual(width.viewport);
});
