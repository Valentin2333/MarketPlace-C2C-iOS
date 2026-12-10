import { listings } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";
import { WebApp } from "../../pages/WebApp.ts";

test.describe("Web app smoke", { tag: "@smoke" }, () => {
  test("listings load from the local API", async ({ page }) => {
    const web = new WebApp(page);
    await web.openListings();
    const newest = listings[0];
    if (!newest) throw new Error("No seeded listings");
    await expect(web.listingTitle(newest.title)).toBeVisible();
  });

  test("a seeded session is recognised", async ({ page, loginAs }) => {
    await loginAs("demo");
    await page.goto("/favorites");
    await expect(page).toHaveURL(/\/favorites$/);
    await expect(page.getByText(listings[0]?.title ?? "")).toBeVisible();
  });
});
