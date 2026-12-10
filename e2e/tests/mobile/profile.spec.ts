import { users } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";

test.describe("Mobile web profile", () => {
  test("View public profile opens your own public page", async ({
    page,
    loginAs,
  }) => {
    await loginAs("demo");
    await page.goto("/profile");
    await page.getByRole("button", { name: "View public profile" }).click();
    await expect(page).toHaveURL(new RegExp(`/profile/${users.demo.id}$`));
    await expect(
      page.getByRole("button", { name: "See all listings" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "More actions" }),
    ).toHaveCount(0);
  });

  test("public profile buttons line up across the screen", async ({
    page,
    loginAs,
  }) => {
    await loginAs("admin");
    await page.goto(`/profile/${users.seller.id}`);
    const seeAll = page.getByRole("button", { name: "See all listings" });
    const ban = page.getByRole("button", { name: "Ban user" });
    await expect(seeAll).toBeVisible();
    await expect(ban).toBeVisible();
    const a = await seeAll.boundingBox();
    const b = await ban.boundingBox();
    const width = page.viewportSize()?.width ?? 0;
    expect(a && b).toBeTruthy();
    if (!a || !b) return;
    expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.width - b.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(a.x + a.width / 2 - width / 2)).toBeLessThanOrEqual(2);
  });
});
