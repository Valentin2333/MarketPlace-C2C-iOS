import type {
  APIRequestContext,
  BrowserContext,
  Page,
  TestInfo,
} from "@playwright/test";
import pg from "pg";
import { listings, SEED_PASSWORD, users } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";
import { expectNoSeriousA11yViolations } from "../../helpers/axe.ts";
import {
  installSession,
  loginViaApi,
  type Session,
} from "../../helpers/session.ts";
import type { StackInfo } from "../../stack/env.ts";

interface TempUser {
  id: string;
  email: string;
  name: string;
}

async function createUser(
  stack: StackInfo,
  label: string,
  testInfo: TestInfo,
): Promise<TempUser> {
  const suffix = `${testInfo.project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `mod-${label}-${suffix}@example.com`;
  const name = `${label[0]?.toUpperCase() ?? ""}${label.slice(1)} ${suffix.slice(-4)}`;
  const client = new pg.Client({ connectionString: stack.databaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, name, city, role, email_verified)
       VALUES ($1, crypt($2, gen_salt('bf', 8)), $3, 'Sofia', 'user', true)
       RETURNING id`,
      [email, SEED_PASSWORD, name],
    );
    const id = rows[0]?.id;
    if (!id) throw new Error("Could not create a test user");
    return { id, email, name };
  } finally {
    await client.end();
  }
}

async function markInstalled(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    window.localStorage.setItem("marketplace.installed", "1");
  });
}

const SHEET_BACKDROP = ".inset-0[aria-label]:not([role])";

const sheetA11y = { exclude: [SHEET_BACKDROP] };

function listingFor(testInfo: TestInfo) {
  const listing = listings[testInfo.project.name.endsWith("dark") ? 11 : 10];
  if (!listing) throw new Error("Missing seeded listing");
  return listing;
}

async function confirmDialog(page: Page, label: string): Promise<void> {
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: label, exact: true }).click();
}

async function adminReports(
  api: APIRequestContext,
  path: string,
): Promise<unknown[]> {
  const admin = await loginViaApi(api, users.admin);
  const response = await api.get(path, {
    headers: { Authorization: `Bearer ${admin.accessToken}` },
  });
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { reports: unknown[] }).reports;
}

test.describe("Mobile web moderation", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ context }) => {
    await markInstalled(context);
  });

  test("demo reports a listing from the report sheet", async ({
    page,
    loginAs,
    checkA11y,
  }, testInfo) => {
    const listing = listingFor(testInfo);
    await loginAs("demo");
    await page.goto(`/report/listing/${listing.id}`);

    const sheet = page.getByRole("dialog", { name: "Report listing" });
    await expect(sheet).toBeVisible();
    await expect(
      sheet.getByRole("button", { name: "Submit", exact: true }),
    ).toBeDisabled();
    await checkA11y(sheetA11y);

    await sheet.getByRole("radio", { name: "Scam or fraud" }).click();
    await expect(
      sheet.getByRole("radio", { name: "Scam or fraud" }),
    ).toHaveAttribute("aria-checked", "true");
    await sheet.getByRole("button", { name: "Submit", exact: true }).click();

    await expect(
      sheet.getByText("Thanks. We'll review this listing."),
    ).toBeVisible();
    await checkA11y(sheetA11y);
  });

  test("the admin sees the report in the queue and dismisses it", async ({
    page,
    api,
    loginAs,
    checkA11y,
  }, testInfo) => {
    const listing = listingFor(testInfo);
    await loginAs("admin");
    await page.goto("/admin");

    const row = page
      .getByTestId("listing-report-row")
      .filter({ hasText: listing.title });
    await expect(row).toBeVisible();
    await checkA11y();

    await row
      .getByRole("button", { name: new RegExp(`^${listing.title}`) })
      .click();
    await expect(page).toHaveURL(new RegExp(`/admin/reports/${listing.id}`));
    await expect(page.getByText("Reports (1)")).toBeVisible();
    await expect(
      page.getByText("Scam or fraud", { exact: true }),
    ).toBeVisible();
    await checkA11y();

    await page
      .getByRole("button", { name: "Dismiss reports", exact: true })
      .click();
    await confirmDialog(page, "Dismiss");
    await expect(page.getByText("Reports dismissed.")).toBeVisible();

    const reports = (await adminReports(api, "/admin/reports")) as {
      listingId: string;
    }[];
    expect(reports.map((report) => report.listingId)).not.toContain(listing.id);
  });

  test("an admin bans a user and the user's next API call is rejected", async ({
    page,
    api,
    stack,
    loginAs,
    checkA11y,
  }, testInfo) => {
    const target = await createUser(stack, "seller", testInfo);
    const targetSession = await loginViaApi(api, target);

    await loginAs("admin");
    await page.goto("/admin?tab=users&filter=all");
    await expect(page.getByRole("tab", { name: "Users" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page
      .getByRole("searchbox", { name: "Search users by email" })
      .fill(target.email);
    const row = page
      .getByTestId("admin-user-row")
      .filter({ hasText: target.email });
    await expect(row).toBeVisible();
    await checkA11y();

    await row
      .getByRole("button", { name: `Ban ${target.email}`, exact: true })
      .click();
    await confirmDialog(page, "Ban");
    await expect(
      page.getByText(`${target.email} has been banned.`),
    ).toBeVisible();

    const rejected = await api.post(`/users/${users.seller.id}/reports`, {
      headers: { Authorization: `Bearer ${targetSession.accessToken}` },
      data: { reason: "other" },
    });
    expect(rejected.status()).toBe(403);
    expect(await rejected.json()).toMatchObject({ code: "ACCOUNT_BANNED" });

    await expect(row.getByText("Banned", { exact: true })).toBeVisible();
    await row
      .getByRole("button", { name: `Unban ${target.email}`, exact: true })
      .click();
    await confirmDialog(page, "Unban");
    await expect(
      page.getByText(`${target.email} has been unbanned.`),
    ).toBeVisible();
  });

  test("a user reports another user, blocks them and unblocks them", async ({
    page,
    api,
    stack,
    context,
    checkA11y,
  }, testInfo) => {
    const blocker = await createUser(stack, "blocker", testInfo);
    const blocked = await createUser(stack, "blocked", testInfo);
    const session: Session = await loginViaApi(api, blocker);
    await installSession(context, "mobile", session);

    await page.goto("/settings/blocked");
    await expect(page.getByText("You haven't blocked anyone.")).toBeVisible();
    await checkA11y();

    await page.goto(`/report/user/${blocked.id}`);
    const sheet = page.getByRole("dialog", { name: "Report user" });
    await sheet
      .getByRole("radio", { name: "Harassment or abusive behavior" })
      .click();
    await sheet.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(
      sheet.getByText("Thanks. We'll review this profile."),
    ).toBeVisible();
    await expect(sheet.getByText("Also block this user?")).toBeVisible();
    await checkA11y(sheetA11y);

    await sheet.getByRole("button", { name: `Block ${blocked.name}` }).click();
    await confirmDialog(page, "Block");
    await expect(sheet.getByText(`${blocked.name} is blocked.`)).toBeVisible();

    await page.goto("/settings/blocked");
    const row = page.getByTestId("blocked-row").filter({
      hasText: blocked.name,
    });
    await expect(row).toBeVisible();
    await checkA11y();

    await row.getByRole("button", { name: `Unblock ${blocked.name}` }).click();
    await expect(page.getByText(`${blocked.name} is unblocked.`)).toBeVisible();
    await expect(page.getByText("You haven't blocked anyone.")).toBeVisible();
  });

  test("a reported message reaches the admin queue and can be dismissed", async ({
    page,
    api,
    stack,
    browser,
    context,
    checkA11y,
  }, testInfo) => {
    const receiver = await createUser(stack, "receiver", testInfo);
    const sender = await createUser(stack, "sender", testInfo);
    const listing = listingFor(testInfo);
    const senderSession = await loginViaApi(api, sender);
    const sent = await api.post(`/messages/${listing.id}/${receiver.id}`, {
      headers: { Authorization: `Bearer ${senderSession.accessToken}` },
      data: { body: `Pay me outside the app ${testInfo.project.name}` },
    });
    expect(sent.status()).toBe(201);
    const { message } = (await sent.json()) as { message: { id: string } };

    await installSession(context, "mobile", await loginViaApi(api, receiver));
    await page.goto(
      `/report/message/${message.id}?listingId=${listing.id}&otherId=${sender.id}`,
    );
    const sheet = page.getByRole("dialog", { name: "Report message" });
    await sheet.getByRole("radio", { name: "Scam or fraud" }).click();
    await sheet.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(
      sheet.getByText("Thanks. We'll review this message."),
    ).toBeVisible();
    await checkA11y(sheetA11y);

    const adminContext = await browser.newContext({
      ...testInfo.project.use,
      baseURL: stack.mobileUrl,
    });
    try {
      await markInstalled(adminContext);
      await installSession(
        adminContext,
        "mobile",
        await loginViaApi(api, users.admin),
      );
      const adminPage = await adminContext.newPage();
      await adminPage.goto("/admin?tab=messages");
      const row = adminPage
        .getByTestId("message-report-row")
        .filter({ hasText: sender.name });
      await expect(row).toBeVisible();
      await expectNoSeriousA11yViolations(adminPage, testInfo);

      await row.getByRole("button", { name: /Pay me outside/ }).click();
      await expect(adminPage.getByText("Reports (1)")).toBeVisible();
      await expect(
        adminPage.getByText(`Pay me outside the app ${testInfo.project.name}`, {
          exact: true,
        }),
      ).toBeVisible();
      await expectNoSeriousA11yViolations(adminPage, testInfo);

      await adminPage
        .getByRole("button", { name: "Dismiss reports", exact: true })
        .click();
      await confirmDialog(adminPage, "Dismiss");
      await expect(adminPage.getByText("Reports dismissed.")).toBeVisible();
    } finally {
      await adminContext.close();
    }
  });

  test("admin screens are not found for a regular user", async ({
    page,
    loginAs,
  }) => {
    await loginAs("demo");
    await page.goto("/admin");
    await expect(page.getByText("Page not found")).toBeVisible();
    await expect(page.getByTestId("listing-report-row")).toHaveCount(0);
  });
});
