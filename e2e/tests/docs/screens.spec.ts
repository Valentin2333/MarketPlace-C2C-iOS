import path from "node:path";
import type { Page, TestInfo } from "@playwright/test";
import { fixtures, users } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";
import { installSession, loginViaApi } from "../../helpers/session.ts";
import { createUser } from "../../helpers/users.ts";

const outputDir = process.env.DOCS_SCREENS;

test.skip(!outputDir, "Set DOCS_SCREENS to an output folder to capture them");
test.use({ deviceScaleFactor: 2, viewport: { width: 393, height: 852 } });

function theme(testInfo: TestInfo): "light" | "dark" {
  return testInfo.project.name.endsWith("dark") ? "dark" : "light";
}

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await expect(page.getByRole("progressbar")).toHaveCount(0, {
    timeout: 15_000,
  });
  await page.waitForFunction(
    () =>
      Array.from(document.images)
        .filter((image) => {
          const box = image.getBoundingClientRect();
          return (
            image.currentSrc !== "" &&
            box.width > 0 &&
            box.bottom > 0 &&
            box.top < window.innerHeight &&
            box.right > 0 &&
            box.left < window.innerWidth
          );
        })
        .every((image) => image.complete),
    undefined,
    { timeout: 15_000 },
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
}

async function capture(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  await settle(page);
  const file = path.join(outputDir ?? "", `${name}-${theme(testInfo)}.png`);
  await page.screenshot({ path: file });
}

const lightOnly = (testInfo: TestInfo) => theme(testInfo) !== "light";

test.describe("Documentation screenshots", () => {
  test("browse", async ({ page, loginAs }, testInfo) => {
    await loginAs("demo");
    await page.goto("/listings");
    await expect(page.getByTestId("browse-grid")).toBeVisible();
    await capture(page, testInfo, "browse");
  });

  test("listing detail", async ({ page, loginAs }, testInfo) => {
    await loginAs("demo");
    await page.goto(`/listings/${fixtures.sellerBike.id}`);
    await expect(
      page.getByRole("heading", { name: fixtures.sellerBike.title }),
    ).toBeVisible();
    await capture(page, testInfo, "listing-detail");
  });

  test("chat", async ({ page, loginAs }, testInfo) => {
    await loginAs("demo");
    await page.goto(
      `/messages/${fixtures.conversation.listing.id}/${users.seller.id}`,
    );
    await expect(page.getByTestId("composer")).toBeVisible();
    await expect(
      page.getByText(fixtures.conversation.messages[3].text),
    ).toBeVisible();
    await capture(page, testInfo, "chat");
  });

  test("login", async ({ page }, testInfo) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
    await capture(page, testInfo, "login");
  });

  test.describe("light only", () => {
    test.beforeEach(({}, testInfo) => {
      test.skip(lightOnly(testInfo), "Light theme only");
    });

    test("filters", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto("/listings/filters");
      await expect(page.getByTestId("filters-apply")).toBeVisible();
      await capture(page, testInfo, "filters");
    });

    test("favorites", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto("/favorites");
      await expect(page.getByTestId("favorites-grid")).toBeVisible();
      await capture(page, testInfo, "favorites");
    });

    test("sell", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto("/sell");
      await expect(
        page.getByText(fixtures.demoRoadBike.title).first(),
      ).toBeVisible();
      await capture(page, testInfo, "sell");
    });

    test("new listing", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto("/sell/new");
      await expect(page.getByTestId("add-photos")).toBeVisible();
      await capture(page, testInfo, "new-listing");
    });

    test("inbox", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto("/messages");
      await expect(page.getByTestId("inbox-list")).toBeVisible();
      await capture(page, testInfo, "inbox");
    });

    test("profile", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto("/profile");
      await expect(page.getByText(users.demo.name).first()).toBeVisible();
      await capture(page, testInfo, "profile");
    });

    test("settings", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto("/settings");
      await expect(page.getByTestId("delete-account-row")).toBeVisible();
      await capture(page, testInfo, "settings");
    });

    test("delete account", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto("/settings/delete-account");
      await expect(page.getByTestId("delete-submit")).toBeVisible();
      await capture(page, testInfo, "delete-account");
    });

    test("report", async ({ page, loginAs }, testInfo) => {
      await loginAs("demo");
      await page.goto(`/report/listing/${fixtures.sellerPhone.id}`);
      const sheet = page.getByRole("dialog", { name: "Report listing" });
      await expect(sheet).toBeVisible();
      await sheet.getByRole("radio", { name: "Scam or fraud" }).click();
      await capture(page, testInfo, "report");
    });

    test("moderation", async ({ page, loginAs }, testInfo) => {
      await loginAs("admin");
      await page.goto("/admin");
      await expect(
        page.getByTestId("listing-report-row").first(),
      ).toBeVisible();
      await capture(page, testInfo, "moderation");
    });

    test("suspended", async ({ page, api, stack, context }, testInfo) => {
      const target = await createUser(stack, "suspended", testInfo);
      const admin = await loginViaApi(api, users.admin);
      const banned = await api.patch(`/users/${target.id}/role`, {
        headers: { Authorization: `Bearer ${admin.accessToken}` },
        data: { role: "banned" },
      });
      expect(banned.ok()).toBe(true);
      await installSession(context, "mobile", await loginViaApi(api, target));
      await page.goto("/profile");
      await expect(page.getByText("Your account is suspended.")).toBeVisible();
      await capture(page, testInfo, "suspended");
    });

    test("update required", async ({ page, api, loginAs }, testInfo) => {
      const live = await api.get("/config");
      const config = (await live.json()) as Record<string, unknown>;
      await page.route(/\/config(\?.*)?$/, (route) =>
        route.fulfill({
          json: {
            ...config,
            minSupportedAppVersion: "99.0.0",
            latestAppVersion: "99.0.0",
          },
        }),
      );
      await loginAs("demo");
      await page.goto("/listings");
      await expect(page.getByText("Update required")).toBeVisible();
      await capture(page, testInfo, "update-required");
    });
  });
});
