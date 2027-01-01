import { expect, test } from "@playwright/test";

test("landing page explains the concept", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "before you know who they are",
  );
  await expect(
    page.getByRole("heading", { name: "Gradual Reveal" }),
  ).toBeVisible();
});

test("app routes require sign-in", async ({ page }) => {
  await page.goto("/deck");
  await expect(page).toHaveURL(/sign-in/);
});

test("onboarding steps require sign-in", async ({ page }) => {
  await page.goto("/onboarding/location");
  await expect(page).toHaveURL(/sign-in/);
});
