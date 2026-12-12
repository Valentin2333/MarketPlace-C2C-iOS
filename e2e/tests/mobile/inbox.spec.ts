import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import {
  fixtures,
  listings,
  type SeedListing,
  users,
} from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";
import { loginViaApi } from "../../helpers/session.ts";
import { MobileShell } from "../../pages/MobileShell.ts";

const seller = users.seller;
const demo = users.demo;

const sellerListings = listings.filter(
  (listing) =>
    listing.owner === "seller" && listing.id !== fixtures.sellerBike.id,
);

function listingFor(testInfo: TestInfo, slot: number): SeedListing {
  const projectOffset = testInfo.project.name.endsWith("dark") ? 5 : 0;
  const listing = sellerListings[projectOffset + slot];
  if (!listing) throw new Error(`No seller listing for slot ${slot}`);
  return listing;
}

async function sendAsSeller(
  api: APIRequestContext,
  listingId: string,
  body: string,
): Promise<void> {
  const session = await loginViaApi(api, seller);
  const response = await api.post(`/messages/${listingId}/${demo.id}`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
    data: { body },
  });
  expect(response.status(), await response.text()).toBe(201);
}

function rowFor(page: Page, title: string) {
  return page.getByRole("button", {
    name: new RegExp(`^${seller.name}, ${escapeRegExp(title)}, `),
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function openInbox(page: Page): Promise<MobileShell> {
  const shell = new MobileShell(page);
  await shell.open("/messages");
  await expect(page.getByTestId("inbox-screen")).toBeVisible();
  return shell;
}

test.describe("Inbox and chat", () => {
  test("shows the seeded conversation and clears the unread badge when a thread opens", async ({
    page,
    api,
    loginAs,
  }, testInfo) => {
    const listing = listingFor(testInfo, 0);
    await sendAsSeller(
      api,
      listing.id,
      `Unread check ${testInfo.project.name}`,
    );
    await loginAs("demo");
    const shell = await openInbox(page);

    await expect(rowFor(page, fixtures.sellerBike.title)).toBeVisible();
    await expect(shell.tab("Inbox")).toHaveAttribute(
      "aria-label",
      /^Inbox, \d+\+? unread$/,
    );

    const row = rowFor(page, listing.title);
    await expect(row).toHaveAccessibleName(/, \d+\+? unread$/);
    await row.click();

    await expect(page).toHaveURL(
      new RegExp(`/messages/${listing.id}/${seller.id}$`),
    );
    await expect(
      page.getByLabel(new RegExp(`^${seller.name}, .+: Unread check`)).first(),
    ).toBeVisible();
    await expect(page.getByRole("tablist")).toBeHidden();

    await page.goBack();
    await expect(shell.tab("Inbox")).toHaveAttribute("aria-selected", "true");
    await expect(rowFor(page, listing.title)).not.toHaveAccessibleName(
      /\d+\+? unread$/,
    );
  });

  test("sends a message", async ({ page, api, loginAs }, testInfo) => {
    const listing = listingFor(testInfo, 1);
    await sendAsSeller(api, listing.id, "Hello from the seller");
    await loginAs("demo");
    await openInbox(page);
    await rowFor(page, listing.title).click();

    const text = `Is it still for sale? ${Date.now()}`;
    const input = page.getByLabel("Message", { exact: true });
    const send = page.getByRole("button", { name: "Send", exact: true });
    await expect(send).toBeDisabled();
    await input.fill(text);
    await send.click();

    await expect(input).toHaveValue("");
    await expect(
      page.getByLabel(new RegExp(`^You, .+: ${escapeRegExp(text)}, Sent$`)),
    ).toBeVisible();
  });

  test("an open thread shows the seller's new message without a reload", async ({
    page,
    api,
    loginAs,
  }, testInfo) => {
    test.slow();
    const listing = listingFor(testInfo, 2);
    await sendAsSeller(api, listing.id, "First message");
    await loginAs("demo");
    await openInbox(page);
    await rowFor(page, listing.title).click();
    await expect(
      page.getByLabel(new RegExp(`^${seller.name}, .+: First message$`)),
    ).toBeVisible();

    const live = `Live update ${Date.now()}`;
    await sendAsSeller(api, listing.id, live);
    await expect(
      page.getByLabel(new RegExp(`^${seller.name}, .+: ${live}$`)),
    ).toBeVisible({ timeout: 30_000 });
  });

  test("deletes a conversation", async ({ page, api, loginAs }, testInfo) => {
    const listing = listingFor(testInfo, 3);
    await sendAsSeller(api, listing.id, "Delete me");
    await loginAs("demo");
    await openInbox(page);
    await expect(rowFor(page, listing.title)).toBeVisible();

    await page
      .getByTestId(`conversation-${listing.id}-${seller.id}`)
      .getByRole("button", { name: `More actions, ${seller.name}` })
      .click();
    await page.getByRole("menuitem", { name: "Delete chat" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete chat" });
    await expect(dialog).toContainText(`Delete your chat with ${seller.name}?`);
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();

    await expect(page.getByText("Chat deleted.")).toBeVisible();
    await expect(rowFor(page, listing.title)).toHaveCount(0);
  });

  test("Enter sends, Shift+Enter adds a line, and a short draft shows no scrollbar", async ({
    page,
    api,
    loginAs,
  }, testInfo) => {
    const listing = listingFor(testInfo, 4);
    await sendAsSeller(api, listing.id, "Is this still available?");
    await loginAs("demo");
    await openInbox(page);
    await rowFor(page, listing.title).click();
    await expect(page.getByTestId("thread-screen")).toBeVisible();

    const composer = page.getByRole("textbox", { name: "Message" });
    await composer.fill("hi");
    const overflow = await composer.evaluate(
      (element) => element.scrollHeight - element.clientHeight,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    await composer.press("Shift+Enter");
    await composer.pressSequentially("second line");
    await expect(composer).toHaveValue("hi\nsecond line");

    const body = `Sent with Enter ${testInfo.project.name}`;
    await composer.fill(body);
    await composer.press("Enter");
    await expect(composer).toHaveValue("");
    await expect(page.getByText(body, { exact: true })).toBeVisible();
  });

  test("the inbox and a thread pass axe", async ({
    page,
    loginAs,
    checkA11y,
  }) => {
    await loginAs("demo");
    await openInbox(page);
    await expect(rowFor(page, fixtures.sellerBike.title)).toBeVisible();
    await checkA11y();

    await rowFor(page, fixtures.sellerBike.title).click();
    await expect(page.getByTestId("thread-screen")).toBeVisible();
    await expect(
      page.getByLabel(new RegExp(`^${seller.name}, .+: Saturday works`)),
    ).toBeVisible();
    await checkA11y();
  });

  test("a guest sees the log in prompt", async ({ page, checkA11y }) => {
    await page.goto("/messages");
    await expect(page.getByText("Log in to see your messages.")).toBeVisible();
    await checkA11y();
  });
});
