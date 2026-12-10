import type { Page } from "@playwright/test";
import {
  listings,
  SEED_PASSWORD,
  type SeedListing,
  type SeedUserKey,
  users,
} from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";
import {
  loginViaApi,
  MOBILE_REFRESH_TOKEN_KEY,
} from "../../helpers/session.ts";
import { MobileShell } from "../../pages/MobileShell.ts";

function seeded(title: string): SeedListing {
  const listing = listings.find((item) => item.title === title);
  if (!listing) throw new Error(`No seeded listing titled ${title}`);
  return listing;
}

const journeyByProject: Record<
  string,
  { user: SeedUserKey; listing: SeedListing; category: string }
> = {
  "mobile-web-light": {
    user: "demo",
    listing: seeded("Acoustic guitar"),
    category: "Music & Instruments",
  },
  "mobile-web-dark": {
    user: "admin",
    listing: seeded("Board game bundle"),
    category: "Games & Consoles",
  },
};

function card(page: Page, listing: SeedListing) {
  return page.getByTestId(`listing-card-${listing.id}`);
}

async function completeLogin(
  page: Page,
  user: SeedUserKey,
  api: Parameters<typeof loginViaApi>[0],
): Promise<"form" | "reload"> {
  await expect(page).toHaveURL(/\/login\?/);
  const returnTo = new URL(page.url()).searchParams.get("returnTo");
  expect(returnTo).toBeTruthy();
  const email = page.getByLabel("Email", { exact: true });
  if (await email.isVisible({ timeout: 3_000 }).catch(() => false)) {
    await email.fill(users[user].email);
    await page.getByLabel("Password", { exact: true }).fill(SEED_PASSWORD);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    return "form";
  }
  const session = await loginViaApi(api, users[user]);
  await page.evaluate(
    ([key, value]) => window.sessionStorage.setItem(key, value),
    [MOBILE_REFRESH_TOKEN_KEY, session.refreshToken] as const,
  );
  await page.goto(returnTo ?? "/listings");
  return "reload";
}

test.describe("Browse and favorites", () => {
  test("the feed loads the seeded listings and passes axe", async ({
    page,
    checkA11y,
  }) => {
    await new MobileShell(page).open("/listings");
    await expect(page.getByTestId("browse-count")).toHaveText(
      `${listings.length} listings`,
    );
    await expect(card(page, seeded("City bike, 28 inch"))).toBeVisible();
    await expect(page.getByRole("button", { name: /^Filters/ })).toBeVisible();
    await checkA11y();
  });

  test("search narrows the feed and keeps the query in the URL", async ({
    page,
  }) => {
    await new MobileShell(page).open("/listings");
    await page.getByRole("searchbox", { name: "Search listings" }).fill("bike");
    await expect(page).toHaveURL(/[?&]q=bike/);
    await expect(card(page, seeded("City bike, 28 inch"))).toBeVisible();
    await expect(card(page, seeded("Road bike, carbon frame"))).toBeVisible();
    await expect(card(page, seeded("Oak dining table"))).toHaveCount(0);
    await page.getByRole("searchbox", { name: "Search listings" }).fill("zzzz");
    await expect(page.getByTestId("browse-no-results")).toBeVisible();
  });

  test("the category chips keep their height when nothing matches", async ({
    page,
  }) => {
    await new MobileShell(page).open("/listings");
    const chips = page.getByLabel("Categories", { exact: true });
    await expect(chips).toBeVisible();
    const before = await chips.boundingBox();
    await page.getByRole("searchbox", { name: "Search listings" }).fill("zzzz");
    await expect(page.getByTestId("browse-no-results")).toBeVisible();
    const after = await chips.boundingBox();
    expect(before).not.toBeNull();
    expect(after?.height).toBeCloseTo(before?.height ?? 0, 0);
  });

  test("the filters sheet applies a category and a price range", async ({
    page,
    checkA11y,
  }) => {
    await new MobileShell(page).open("/listings");
    await page.getByRole("button", { name: /^Filters/ }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet).toBeVisible();
    await checkA11y();
    await sheet.getByRole("button", { name: "Furniture", exact: true }).click();
    await sheet.getByLabel("Minimum price").fill("100");
    await sheet.getByTestId("filters-apply").click();
    await expect(page).toHaveURL(/category=\d+/);
    await expect(page).toHaveURL(/min=100/);
    await expect(card(page, seeded("Oak dining table"))).toBeVisible();
    await expect(card(page, seeded("Bookshelf, white"))).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Remove filter Furniture" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Filters, 2 active" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(page.getByTestId("browse-count")).toHaveText(
      `${listings.length} listings`,
    );
  });

  test("listing detail, photos, seller profile and user listings", async ({
    page,
    checkA11y,
  }) => {
    const bike = seeded("City bike, 28 inch");
    await new MobileShell(page).open("/listings");
    await card(page, bike).click();
    await expect(page).toHaveURL(new RegExp(`/listings/${bike.id}$`));
    await expect(page.getByRole("heading", { name: bike.title })).toBeVisible();
    await expect(page.getByTestId("listing-price")).toHaveText("€180.00");
    await expect(
      page.getByRole("button", { name: "Message seller" }),
    ).toBeVisible();
    await checkA11y();

    await page
      .getByRole("button", { name: `Photo 1 of 3, ${bike.title}` })
      .click();
    await expect(page).toHaveURL(new RegExp(`/listings/${bike.id}/photos`));
    await expect(page.getByText("1 / 3")).toBeVisible();
    await checkA11y();
    await page.getByRole("button", { name: "Next photo" }).click();
    await expect(page.getByText("2 / 3")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("3 / 3")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Next photo" }),
    ).toBeDisabled();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByText("2 / 3")).toBeVisible();
    await page.getByRole("button", { name: "Close photos" }).click();
    await expect(page).toHaveURL(new RegExp(`/listings/${bike.id}$`));

    await page.getByTestId("listing-seller").click();
    await expect(page).toHaveURL(new RegExp(`/profile/${users.seller.id}$`));
    await expect(
      page
        .getByTestId("public-profile")
        .getByRole("heading", { name: users.seller.name }),
    ).toBeVisible();
    await checkA11y();
    await page.getByRole("button", { name: "See all listings" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/profile/${users.seller.id}/listings$`),
    );
    await expect(
      page.getByTestId("user-listings").getByTestId(`listing-card-${bike.id}`),
    ).toBeVisible();
    await checkA11y();
  });

  test("an unknown listing shows the gone state", async ({ page }) => {
    await page.goto("/listings/not-a-uuid");
    await expect(page.getByTestId("gone-state")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Browse listings" }),
    ).toBeVisible();
  });

  test("guests see the favorites sign-in state", async ({
    page,
    checkA11y,
  }) => {
    await new MobileShell(page).open("/favorites");
    await expect(page.getByTestId("favorites-guest")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
    await checkA11y();
  });

  test("a toast has no close button and swipes away", async ({
    page,
    loginAs,
  }, testInfo) => {
    const listing = testInfo.project.name.endsWith("dark")
      ? seeded("Free moving boxes")
      : seeded("iPhone 14, 128 GB");
    await loginAs("demo");
    const shell = new MobileShell(page);
    await shell.open(`/listings/${listing.id}`);
    const add = page.getByRole("button", {
      name: `Add to favorites, ${listing.title}`,
    });
    const remove = page.getByRole("button", {
      name: `Remove from favorites, ${listing.title}`,
    });
    await expect(add.or(remove)).toBeVisible({ timeout: 15_000 });
    if (await add.isVisible()) await add.click();
    await expect(remove).toBeVisible({ timeout: 15_000 });
    await shell.goToTab("Favorites");
    await page
      .getByRole("button", { name: `Remove from favorites, ${listing.title}` })
      .click();
    const toast = page.getByTestId("toast");
    await expect(toast).toContainText("Removed from favorites.");
    await expect(toast.getByRole("button", { name: "Dismiss" })).toHaveCount(0);
    const box = await toast.boundingBox();
    if (!box) throw new Error("toast has no box");
    await page.mouse.move(box.x + 40, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 40, box.y + box.height / 2 + 40, {
      steps: 5,
    });
    await page.mouse.move(box.x + 40, box.y + box.height / 2 + 120, {
      steps: 5,
    });
    await page.mouse.up();
    await expect(toast).toHaveCount(0, { timeout: 2_000 });
  });

  test("favorite while signed out, log in, see it in Favorites, unfavorite", async ({
    page,
    api,
    checkA11y,
  }, testInfo) => {
    test.setTimeout(120_000);
    const journey = journeyByProject[testInfo.project.name];
    test.skip(!journey, "only the mobile web projects run this journey");
    if (!journey) return;
    const { listing, user, category } = journey;
    const heartAdd = `Add to favorites, ${listing.title}`;
    const heartRemove = `Remove from favorites, ${listing.title}`;

    const shell = new MobileShell(page);
    await shell.open("/listings");
    await page.getByRole("button", { name: /^Filters/ }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await sheet.getByRole("button", { name: category, exact: true }).click();
    await sheet.getByTestId("filters-apply").click();
    await card(page, listing).click();
    await expect(page).toHaveURL(new RegExp(`/listings/${listing.id}$`));

    await page.getByRole("button", { name: heartAdd }).click();
    const login = await completeLogin(page, user, api);

    await expect(page).toHaveURL(new RegExp(`/listings/${listing.id}$`));
    if (login === "reload") {
      await expect(page.getByRole("button", { name: heartAdd })).toBeVisible({
        timeout: 15_000,
      });
      await page.getByRole("button", { name: heartAdd }).click();
    }
    await expect(page.getByRole("button", { name: heartRemove })).toBeVisible({
      timeout: 15_000,
    });

    await shell.goToTab("Favorites");
    await expect(page).toHaveURL(/\/favorites$/);
    const favoriteCard = page.getByTestId(`favorite-card-${listing.id}`);
    await expect(favoriteCard).toBeVisible();
    await checkA11y();

    await page.getByRole("button", { name: heartRemove }).click();
    await expect(favoriteCard).toHaveCount(0);
    await expect(page.getByText("Removed from favorites.")).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("favorites-screen")).toBeVisible();
    await expect(page.getByTestId(`favorite-card-${listing.id}`)).toHaveCount(
      0,
    );
  });
});
