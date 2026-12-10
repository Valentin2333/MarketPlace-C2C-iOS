import type { Page, TestInfo } from "@playwright/test";
import { listings, users } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";
import { installSession, loginViaApi } from "../../helpers/session.ts";
import { createUser } from "../../helpers/users.ts";

function listingFor(testInfo: TestInfo) {
  const listing = listings[testInfo.project.name.endsWith("dark") ? 13 : 12];
  if (listing?.owner !== "seller") {
    throw new Error("Missing seeded seller listing");
  }
  return listing;
}

async function openMoreMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: "More actions", exact: true }).click();
  await expect(page.getByRole("menu")).toBeVisible();
}

test.describe("Mobile web safety entry points", () => {
  test("a buyer reports a listing from its detail, then blocks the seller from their profile", async ({
    page,
    api,
    stack,
    context,
    checkA11y,
  }, testInfo) => {
    const listing = listingFor(testInfo);
    const seller = users.seller;
    const buyer = await createUser(stack, "reporter", testInfo);
    await installSession(context, "mobile", await loginViaApi(api, buyer));

    await page.goto(`/listings/${listing.id}`);
    await expect(
      page.getByRole("heading", { name: listing.title }).first(),
    ).toBeVisible();
    await openMoreMenu(page);
    await checkA11y();
    await page.getByRole("menuitem", { name: "Report listing" }).click();

    await expect(page).toHaveURL(new RegExp(`/report/listing/${listing.id}`));
    const sheet = page.getByRole("dialog", { name: "Report listing" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("radio", { name: "Scam or fraud" }).click();
    await sheet.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(
      sheet.getByText("Thanks. We'll review this listing."),
    ).toBeVisible();

    await page.goto(`/profile/${seller.id}`);
    await expect(
      page.getByRole("heading", { name: seller.name }).first(),
    ).toBeVisible();
    await openMoreMenu(page);
    await expect(
      page.getByRole("menuitem", { name: "Report user" }),
    ).toBeVisible();
    await page.getByRole("menuitem", { name: "Block", exact: true }).click();

    const dialog = page.getByRole("alertdialog");
    await expect(dialog.getByText(`Block ${seller.name}?`)).toBeVisible();
    await checkA11y();
    await dialog.getByRole("button", { name: "Block", exact: true }).click();
    await expect(page.getByText(`${seller.name} is blocked.`)).toBeVisible();

    await openMoreMenu(page);
    await expect(
      page.getByRole("menuitem", { name: "Unblock", exact: true }),
    ).toBeVisible();

    await page.goto("/settings/blocked");
    await expect(
      page.getByTestId("blocked-row").filter({ hasText: seller.name }),
    ).toBeVisible();
  });
});
