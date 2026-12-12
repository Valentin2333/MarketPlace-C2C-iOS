import type { Page } from "@playwright/test";
import { fixtures, users } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";

const widths = [
  { name: "se-1st-gen", width: 320, height: 568 },
  { name: "mini", width: 375, height: 812 },
  { name: "pro-max", width: 430, height: 932 },
] as const;

const signedInRoutes = [
  { name: "browse", path: "/listings", ready: "browse-screen" },
  {
    name: "detail",
    path: `/listings/${fixtures.sellerBike.id}`,
    ready: null,
  },
  { name: "filters", path: "/listings/filters", ready: "filters-apply" },
  {
    name: "thread",
    path: `/messages/${fixtures.sellerBike.id}/${users.seller.id}`,
    ready: "composer",
  },
  { name: "inbox", path: "/messages", ready: "inbox-screen" },
  { name: "sell-new", path: "/sell/new", ready: null },
  { name: "profile", path: "/profile", ready: null },
] as const;

async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function snapshot(page: Page, name: string): Promise<void> {
  const dir = process.env.RESPONSIVE_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

test.describe("Layouts adapt to phone sizes", () => {
  for (const size of widths) {
    test(`signed-in screens fit a ${size.width} pt wide phone`, async ({
      page,
      loginAs,
    }, testInfo) => {
      test.slow();
      await page.setViewportSize({ width: size.width, height: size.height });
      await loginAs("demo");
      for (const route of signedInRoutes) {
        await page.goto(route.path);
        if (route.ready) {
          await expect(page.getByTestId(route.ready)).toBeVisible();
        }
        await page.waitForTimeout(500);
        await expectNoHorizontalOverflow(page);
        await snapshot(
          page,
          `${testInfo.project.name}-${size.name}-${route.name}`,
        );
      }
    });

    test(`the composer sits at the bottom without a tab bar on a ${size.width} pt wide phone`, async ({
      page,
      loginAs,
    }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await loginAs("demo");
      await page.goto(`/messages/${fixtures.sellerBike.id}/${users.seller.id}`);
      const input = page.getByRole("textbox", { name: "Message" });
      await expect(input).toBeVisible();
      await expect(page.getByRole("tablist")).toBeHidden();
      const box = await input.boundingBox();
      expect(box).not.toBeNull();
      expect(box?.height).toBeLessThanOrEqual(46);
      if (box) {
        expect(box.y + box.height).toBeLessThanOrEqual(size.height - 8);
        expect(box.y + box.height).toBeGreaterThanOrEqual(size.height - 24);
      }
    });

    test(`login fits a ${size.width} pt wide phone`, async ({
      page,
    }, testInfo) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto("/login");
      await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await snapshot(page, `${testInfo.project.name}-${size.name}-login`);
    });
  }
});
