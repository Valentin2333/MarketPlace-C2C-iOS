import type { Page } from "@playwright/test";
import { fixtures, users } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";

async function headerText(page: Page): Promise<string> {
  return page.evaluate(() =>
    Array.from(
      document.querySelectorAll('[role="heading"], [role="banner"], header'),
    )
      .map((element) => element.textContent ?? "")
      .join("\n"),
  );
}

async function expectNoRoutePathWhileLoading(page: Page, path: string) {
  await page.goto(path);
  const loading = page.getByTestId("loading-state").last();
  await expect(loading).toBeVisible();
  let samples = 0;
  while (samples < 40 && (await loading.isVisible())) {
    expect(await headerText(page)).not.toMatch(/[[\]]/);
    samples += 1;
    await page.waitForTimeout(25);
  }
  expect(samples).toBeGreaterThan(0);
}

test.describe("Mobile web route titles", () => {
  test.beforeEach(async ({ page, stack, loginAs }) => {
    await loginAs("demo");
    await page.route(`${stack.apiUrl}/**`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
  });

  test("listing detail shows no route path while it loads", async ({
    page,
  }) => {
    await expectNoRoutePathWhileLoading(
      page,
      `/listings/${fixtures.sellerBike.id}`,
    );
  });

  test("a public profile shows no route path while it loads", async ({
    page,
  }) => {
    await expectNoRoutePathWhileLoading(page, `/profile/${users.seller.id}`);
  });

  test("a chat thread shows no route path while it loads", async ({ page }) => {
    await expectNoRoutePathWhileLoading(
      page,
      `/messages/${fixtures.conversation.listing.id}/${users.seller.id}`,
    );
  });
});
