import { existsSync } from "node:fs";
import path from "node:path";
import { expect, test } from "../../fixtures/test.ts";
import { MOBILE_TABS, MobileShell } from "../../pages/MobileShell.ts";
import { mobileDir } from "../../stack/paths.ts";

const hasDesignSystem = existsSync(
  path.join(mobileDir, "app", "dev", "gallery.tsx"),
);

test.describe("Mobile web smoke", { tag: "@smoke" }, () => {
  test("the app loads on Browse with the system appearance", async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    const shell = new MobileShell(page);
    await shell.open("/");
    await expect(page).toHaveURL(/\/listings$/);

    const expectedScheme = testInfo.project.use.colorScheme ?? "light";
    const prefersDark = await page.evaluate(
      () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
    expect(prefersDark).toBe(expectedScheme === "dark");
    expect(errors).toEqual([]);
  });

  test("every tab renders and routes", async ({ page }) => {
    const shell = new MobileShell(page);
    await shell.open("/listings");
    await expect(shell.tabBar.getByRole("tab")).toHaveCount(MOBILE_TABS.length);

    for (const tab of MOBILE_TABS) {
      await shell.goToTab(tab.label);
      await expect(page).toHaveURL(new RegExp(`${tab.path}$`));
      await expect(shell.tab(tab.label)).toHaveAttribute(
        "aria-selected",
        "true",
      );
    }
  });

  test("Browse passes axe", async ({ page, checkA11y }) => {
    test.fixme(
      !hasDesignSystem,
      "The pre-design-system placeholder fails colour contrast in light mode; feat/design-system fixes it",
    );
    await new MobileShell(page).open("/listings");
    await checkA11y();
  });

  test("the dev gallery passes axe", async ({ page, checkA11y }) => {
    test.skip(
      !hasDesignSystem,
      "app/dev/gallery.tsx is not on this branch yet (design-system work)",
    );
    await page.goto("/dev/gallery");
    await expect(page.getByText("Every design-system component")).toBeVisible();
    await checkA11y();
  });
});
