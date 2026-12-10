import type { Locator, Page } from "@playwright/test";

export const MOBILE_TABS = [
  { label: "Browse", path: "/listings" },
  { label: "Favorites", path: "/favorites" },
  { label: "Sell", path: "/sell" },
  { label: "Inbox", path: "/messages" },
  { label: "Profile", path: "/profile" },
] as const;

export type MobileTabLabel = (typeof MOBILE_TABS)[number]["label"];

export class MobileShell {
  readonly tabBar: Locator;

  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.tabBar = page.getByRole("tablist");
  }

  tab(label: MobileTabLabel): Locator {
    return this.tabBar.getByRole("tab", { name: new RegExp(`^${label}\\b`) });
  }

  async open(path = "/"): Promise<void> {
    await this.page.goto(path);
    await this.tabBar.waitFor();
  }

  async goToTab(label: MobileTabLabel): Promise<void> {
    await this.tab(label).click();
  }
}
