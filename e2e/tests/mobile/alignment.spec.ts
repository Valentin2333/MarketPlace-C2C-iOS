import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../../fixtures/test.ts";

async function centreOffset(page: Page, first: Locator, last = first) {
  await expect(first).toBeVisible();
  await expect(last).toBeVisible();
  const a = await first.boundingBox();
  const b = await last.boundingBox();
  const width = page.viewportSize()?.width ?? 0;
  expect(a && b).toBeTruthy();
  if (!a || !b) return Number.POSITIVE_INFINITY;
  return Math.abs((a.x + b.x + b.width) / 2 - width / 2);
}

test.describe("Mobile web centred links", () => {
  test("Change photo sits centred under the avatar", async ({
    page,
    loginAs,
  }) => {
    await loginAs("demo");
    await page.goto("/profile/edit");
    const offset = await centreOffset(page, page.getByTestId("avatar-button"));
    expect(offset).toBeLessThanOrEqual(2);
  });

  test("Forgot password is centred on the log in screen", async ({ page }) => {
    await page.goto("/login");
    const offset = await centreOffset(
      page,
      page.getByRole("button", { name: "Forgot password?", exact: true }),
    );
    expect(offset).toBeLessThanOrEqual(2);
  });

  test("the Terms and Privacy Policy row is centred on register", async ({
    page,
  }) => {
    await page.goto("/register");
    const offset = await centreOffset(
      page,
      page.getByRole("button", { name: "Terms", exact: true }),
      page.getByRole("button", { name: "Privacy Policy", exact: true }),
    );
    expect(offset).toBeLessThanOrEqual(2);
  });
});
