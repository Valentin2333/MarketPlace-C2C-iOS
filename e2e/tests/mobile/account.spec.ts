import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import { SEED_PASSWORD, users } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";
import { firstLink, waitForEmail } from "../../helpers/mailbox.ts";
import { installSession, type Session } from "../../helpers/session.ts";

const VERIFY_SUBJECT = "Verify your MarketPlace";
const RESET_SUBJECT = "Reset your MarketPlace";
const NEW_PASSWORD = "Fresh-e2e-pass-2";

function uniqueEmail(testInfo: TestInfo, label: string): string {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const project = testInfo.project.name.replace(/[^a-z0-9]/gi, "");
  return `account-${label}-${project}-${suffix}@example.com`.toLowerCase();
}

function appPath(link: URL): string {
  return `${link.pathname}${link.search}`;
}

async function registerVerified(
  api: APIRequestContext,
  email: string,
  name: string,
): Promise<Session> {
  const registered = await api.post("/auth/register", {
    data: { email, password: SEED_PASSWORD, name },
  });
  expect(registered.status(), await registered.text()).toBe(201);
  const token = firstLink(
    await waitForEmail(email, VERIFY_SUBJECT),
  ).searchParams.get("token");
  const confirmed = await api.post("/auth/verify-email/confirm", {
    data: { token },
  });
  expect(confirmed.ok(), await confirmed.text()).toBe(true);
  return (await confirmed.json()) as Session;
}

async function logIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByTestId("login-submit").click();
}

test.describe("Account", () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => {
      try {
        window.localStorage.setItem("marketplace.installed", "1");
      } catch {
        return;
      }
    });
  });

  test("logs in as the demo user", async ({ page, checkA11y }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: "Welcome back" }),
    ).toBeVisible();
    await checkA11y();

    await logIn(page, users.demo.email, SEED_PASSWORD);

    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByTestId("profile-header")).toContainText(
      users.demo.name,
    );
    await expect(page.getByTestId("profile-header")).toContainText(
      users.demo.email,
    );
    await checkA11y();
  });

  test("shows an error for a wrong password", async ({ page }) => {
    await page.goto("/login");
    await logIn(page, users.demo.email, "Wrong-password-9");

    await expect(page.getByTestId("form-banner")).toContainText(
      "Incorrect email or password",
    );
    await expect(page).toHaveURL(/\/login/);
  });

  test("registers and lands on the check-email screen", async ({
    page,
    checkA11y,
  }, testInfo) => {
    const email = uniqueEmail(testInfo, "register");
    await page.goto("/register");
    await expect(
      page.getByRole("heading", { name: "Create an account" }),
    ).toBeVisible();
    await checkA11y();

    await page.getByLabel("Name", { exact: true }).fill("Nadia Tester");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(SEED_PASSWORD);
    await page
      .getByLabel("Confirm password", { exact: true })
      .fill(SEED_PASSWORD);
    await page.getByTestId("register-submit").click();

    await expect(page).toHaveURL(/\/check-email\?/);
    await expect(
      page.getByRole("heading", { name: "Check your email" }),
    ).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    await checkA11y();

    const link = firstLink(await waitForEmail(email, VERIFY_SUBJECT));
    await page.goto(appPath(link));
    await expect(page.getByText(/Your email is verified/)).toBeVisible();
  });

  test("resets the password from the emailed link", async ({
    page,
    api,
    checkA11y,
  }, testInfo) => {
    const email = uniqueEmail(testInfo, "reset");
    await registerVerified(api, email, "Reset Tester");

    await page.goto("/forgot-password");
    await checkA11y();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByTestId("forgot-submit").click();
    await expect(page.getByText(email)).toBeVisible();

    const link = firstLink(await waitForEmail(email, RESET_SUBJECT));
    await page.goto(appPath(link));
    await expect(
      page.getByRole("heading", { name: "Set a new password" }),
    ).toBeVisible();
    await checkA11y();
    await page.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD);
    await page
      .getByLabel("Confirm password", { exact: true })
      .fill(NEW_PASSWORD);
    await page.getByTestId("reset-submit").click();

    await expect(page).toHaveURL(/\/login/);
    await logIn(page, email, NEW_PASSWORD);
    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByTestId("profile-header")).toContainText(email);
  });

  test("edits the profile name and city", async ({
    page,
    api,
    context,
    checkA11y,
  }, testInfo) => {
    const email = uniqueEmail(testInfo, "edit");
    const session = await registerVerified(api, email, "Edit Tester");
    await installSession(context, "mobile", session);

    await page.goto("/profile/edit");
    await expect(page.getByLabel("Name", { exact: true })).toHaveValue(
      "Edit Tester",
    );
    await checkA11y();

    await page.getByLabel("Name", { exact: true }).fill("Edited Tester");
    await page.getByLabel("City", { exact: true }).fill("Burgas");
    await page.getByTestId("edit-save").click();

    await expect(page).toHaveURL(/\/profile$/);
    await expect(page.getByTestId("profile-header")).toContainText(
      "Edited Tester",
    );
    await expect(page.getByTestId("profile-header")).toContainText("Burgas");
  });

  test("switches the appearance and keeps it after a reload", async ({
    page,
    loginAs,
    checkA11y,
  }, testInfo) => {
    await loginAs("demo");
    await page.goto("/settings");
    const target =
      testInfo.project.use.colorScheme === "dark" ? "Light" : "Dark";
    const segment = page.getByRole("tab", { name: target, exact: true });
    await segment.click();
    await expect(segment).toHaveAttribute("aria-selected", "true");
    await checkA11y();

    await page.reload();
    await expect(
      page.getByRole("tab", { name: target, exact: true }),
    ).toHaveAttribute("aria-selected", "true");

    await page.getByRole("tab", { name: "System", exact: true }).click();
    await expect(
      page.getByRole("tab", { name: "System", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
  });

  test("signs out and shows the guest profile", async ({ page, loginAs }) => {
    await loginAs("demo");
    await page.goto("/profile");
    await expect(page.getByTestId("profile-header")).toBeVisible();

    await page.getByRole("button", { name: "Log out" }).click();
    await page.getByRole("menuitem", { name: "Log out" }).click();

    await expect(page).toHaveURL(/\/listings$/);
    await page.goto("/profile");
    await expect(page.getByTestId("guest-card")).toBeVisible();
  });

  test("help and legal pages pass axe", async ({ page, checkA11y }) => {
    for (const [path, heading] of [
      ["/faq", "Help & FAQ"],
      ["/terms", "Terms & Conditions"],
      ["/privacy", "Privacy Policy"],
      ["/prohibited-items", "What you can't sell"],
    ] as const) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: heading }).first(),
      ).toBeVisible();
      await checkA11y();
    }
  });
});
