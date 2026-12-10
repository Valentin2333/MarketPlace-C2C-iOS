import { listings } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";

test.describe("Mobile web favorites", () => {
  test("removing one favorite keeps the others on screen", async ({
    page,
    api,
    stack,
    loginAs,
  }, testInfo) => {
    const session = await loginAs("seller");
    const headers = { Authorization: `Bearer ${session.accessToken}` };
    const offset = testInfo.project.name.endsWith("dark") ? 2 : 0;
    const [removed, kept] = listings
      .filter((listing) => listing.owner === "demo")
      .slice(offset, offset + 2);
    if (!removed || !kept) throw new Error("not enough demo listings");
    for (const listing of [removed, kept]) {
      await api.post(`/favorites/${listing.id}`, { headers });
    }

    await page.goto("/favorites");
    const keptCard = page.getByTestId(`favorite-card-${kept.id}`);
    await expect(keptCard).toBeVisible();

    await page.route(`${stack.apiUrl}/**`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    });
    await page
      .getByRole("button", { name: `Remove from favorites, ${removed.title}` })
      .click();

    for (let i = 0; i < 30; i++) {
      expect(await keptCard.count()).toBe(1);
      await page.waitForTimeout(50);
    }
    await expect(page.getByTestId(`favorite-card-${removed.id}`)).toHaveCount(
      0,
    );
    await expect(keptCard).toBeVisible();

    await page.unroute(`${stack.apiUrl}/**`);
    await api.delete(`/favorites/${kept.id}`, { headers });
  });

  test("pages show a spinner with Loading text while they load", async ({
    page,
    stack,
    loginAs,
  }) => {
    await loginAs("demo");
    await page.route(`${stack.apiUrl}/**`, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto("/favorites");
    await expect(page.getByTestId("loading-state")).toBeVisible();
    await expect(page.getByText("Loading…")).toBeVisible();
  });
});
