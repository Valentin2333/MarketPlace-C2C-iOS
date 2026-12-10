import type { Locator, Page } from "@playwright/test";

export class WebApp {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async openListings(): Promise<void> {
    await this.page.goto("/listings");
  }

  listingTitle(title: string): Locator {
    return this.page.getByText(title, { exact: true }).first();
  }
}
