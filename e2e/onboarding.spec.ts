import { expect, test } from "@playwright/test";

test("guest finishes screens 1 to 5 and lands on the account step", async ({ page }) => {
  await page.goto("/start");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();

  await expect(page.getByRole("heading", { name: "Where is it registered?" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Onboarding progress" })).toBeVisible();

  await page.getByRole("radio", { name: /United Kingdom/ }).click();
  await expect(page.getByRole("heading", { name: "What are you starting?" })).toBeVisible();

  await page.getByRole("radio", { name: /UK Private Limited Company/ }).click();
  await expect(page.getByRole("heading", { name: "Pick a package." })).toBeVisible();

  await page.getByRole("radio", { name: /Premium/ }).click();
  await expect(page.getByRole("heading", { name: "Name your company." })).toBeVisible();

  await page.getByLabel("First choice").fill("Northline Studio Ltd");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Your plan is ready." })).toBeVisible();
  await expect(page.getByText("Northline Studio Ltd")).toBeVisible();
  await expect(page.getByText("Total so far")).toHaveCount(0);

  await page.getByRole("button", { name: "Save your progress" }).click();
  await expect(page.getByRole("heading", { name: "Save your progress." })).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();

  await page.getByLabel("Email").fill("guest@example.com");
  await page.getByRole("button", { name: "Save my progress" }).click();

  await expect(page.getByText("Signed in as guest@example.com")).toBeVisible();
});

test("a guest can leave and resume without losing answers", async ({ page }) => {
  await page.goto("/start");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();

  await page.getByRole("radio", { name: /United States/ }).click();
  await page.getByRole("radio", { name: /Delaware LLC/ }).click();
  await expect(page.getByRole("heading", { name: "Pick a package." })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Continue where you left off." })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Pick a package." })).toBeVisible();
});
