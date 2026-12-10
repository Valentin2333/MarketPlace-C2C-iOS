import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "../../fixtures/test.ts";
import { MobileShell } from "../../pages/MobileShell.ts";

const PNG_FIXTURE = Buffer.from(
  [
    "iVBORw0KGgoAAAANSUhEUgAAABgAAAAQCAIAAACDRijCAAAClUlEQVR4nAXBkQLFIABA0X1YGIZhGIbBIBgEg2AQDIJBMAgGwWAwGFx4MNgHvXMGRkEQTIIomAVJsAiyYBUUwSaogl3QBIegC07BJbgFjwDBT/AKPjEwSoJkkkTJLEmSRZIlq6RINkmV7JImOSRdckouyS15JEh+klfyyYFRERSTIipmRVIsiqxYFUWxKapiVzTFoeiKU3EpbsWjQPFTvIpPDYyaoJk0UTNrkmbRZM2qKZpNUzW7pmkOTdecmktzax4Nmp/m1Xx6YDQEw2SIhtmQDIshG1ZDMWyGatgNzXAYuuE0XIbb8Bgw/Ayv4TMDoyVYJku0zJZkWSzZslqKZbNUy25plsPSLaflstyWx4LlZ3ktnx0YHcExOaJjdiTH4siO1VEcm6M6dkdzHI7uOB2X43Y8Dhw/x+v43MDoCZ7JEz2zJ3kWT/asnuLZPNWze5rn8HTP6bk8t+fx4Pl5Xs/nB8ZACEyBGJgDKbAEcmANlMAWqIE90AJHoAfOwBW4A0+AwC/wBr4wMEZCZIrEyBxJkSWSI2ukRLZIjeyRFjkiPXJGrsgdeSJEfpE38sWBMRESUyIm5kRKLImcWBMlsSVqYk+0xJHoiTNxJe7EkyDxS7yJLw2MmZCZMjEzZ1JmyeTMmimZLVMze6ZljkzPnJkrc2eeDJlf5s18eWAshMJUiIW5kApLIRfWQilshVrYC61wFHrhLFyFu/AUKPwKb+ErA2MlVKZKrMyVVFkqubJWSmWr1MpeaZWj0itn5arcladC5Vd5K18dGBuhMTViY26kxtLIjbVRGlujNvZGaxyN3jgbV+NuPA0av8bb+NrA2AmdqRM7cyd1lk7urJ3S2Tq1s3da5+j0ztm5Onfn6dD5dd7O1//MDdkfQs9jYgAAAABJRU5ErkJggg==",
  ].join(""),
  "base64",
);

const INSTALL_MARKER_KEY = "marketplace.installed";

async function markInstalled(context: BrowserContext): Promise<void> {
  await context.addInitScript((key) => {
    window.localStorage.setItem(key, "1");
  }, INSTALL_MARKER_KEY);
}

function uniqueTitle(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
}

async function openNewListing(page: Page): Promise<void> {
  const shell = new MobileShell(page);
  await shell.open("/sell");
  await page.getByRole("button", { name: "List an item" }).first().click();
  await expect(page).toHaveURL(/\/sell\/new$/);
  await expect(page.getByLabel("Title")).toBeVisible();
}

async function chooseCategory(page: Page, name: string): Promise<void> {
  await page.getByTestId("field-categoryId").click();
  const picker = page.getByRole("dialog", { name: "Category" });
  await expect(picker).toBeVisible();
  await picker.getByText(name, { exact: true }).click();
  await expect(picker).toBeHidden();
}

async function openRowMenu(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: `More actions for ${title}` }).click();
  await expect(page.getByRole("menu")).toBeVisible();
}

test.describe("Sell tab", () => {
  test("a guest sees the sell explainer with Log in", async ({
    page,
    checkA11y,
  }) => {
    await new MobileShell(page).open("/sell");
    await expect(page.getByTestId("sell-guest")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
    await checkA11y();
  });

  test("create with a photo, edit the price, then delete", async ({
    page,
    context,
    loginAs,
    checkA11y,
  }) => {
    test.setTimeout(90_000);
    await markInstalled(context);
    await loginAs("demo");
    const title = uniqueTitle("E2E desk lamp");

    await new MobileShell(page).open("/sell");
    await expect(
      page.getByRole("button", { name: "List an item" }).first(),
    ).toBeVisible();
    await expect(page.getByText("Road bike, carbon frame")).toBeVisible();
    await checkA11y();

    await openNewListing(page);
    await checkA11y();

    const chooser = page.waitForEvent("filechooser");
    await page.getByTestId("add-photos").click();
    await (await chooser).setFiles({
      name: "lamp.png",
      mimeType: "image/png",
      buffer: PNG_FIXTURE,
    });
    await expect(page.getByTestId("photo-tile-0")).toBeVisible();
    await expect(page.getByText("1/5", { exact: true })).toBeVisible();

    await page.getByLabel("Title").fill(title);
    await chooseCategory(page, "Electronics");
    await page.getByLabel("Price (€)").fill("12,50");
    await page.getByLabel("City").fill("Sofia");
    await page
      .getByLabel("Description")
      .fill("A warm desk lamp with a fabric shade, works perfectly.");
    await page.getByRole("button", { name: "Publish" }).click();

    await expect(page).toHaveURL(/\/listings\/[0-9a-f-]{36}$/, {
      timeout: 30_000,
    });
    const listingId = page.url().split("/").pop() ?? "";

    await new MobileShell(page).open("/sell");
    const row = page.getByTestId(`my-listing-${listingId}`);
    await expect(row).toBeVisible();
    await expect(row).toContainText(title);
    await expect(row).toContainText("€12.50");

    await openRowMenu(page, title);
    await page.getByRole("menuitem", { name: "Edit" }).click();
    await expect(page).toHaveURL(new RegExp(`/listings/${listingId}/edit$`));
    await expect(page.getByLabel("Title")).toHaveValue(title);
    await expect(page.getByTestId("photo-tile-0")).toBeVisible();
    await checkA11y();

    await page.getByLabel("Price (€)").fill("15");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL(/\/sell$/, { timeout: 30_000 });
    await expect(row).toContainText("€15.00");

    await openRowMenu(page, title);
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Delete this listing?");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Listing deleted.")).toBeVisible();
    await expect(row).toBeHidden();
  });

  test("mark as sold", async () => {
    test.fixme(
      true,
      "The API doesn't return a listing status yet (BC-13, lead decision 6), so Mark as sold is deferred",
    );
  });

  test("publishing an empty form shows inline validation errors", async ({
    page,
    context,
    loginAs,
    checkA11y,
  }) => {
    await markInstalled(context);
    await loginAs("demo");
    await openNewListing(page);
    await page.getByLabel("City").fill("");
    await page.getByRole("button", { name: "Publish" }).click();

    await expect(page.getByText("Title is required")).toBeVisible();
    await expect(page.getByText("Please choose a category")).toBeVisible();
    await expect(page.getByText("Price is required")).toBeVisible();
    await expect(page.getByText("City is required")).toBeVisible();
    await expect(page.getByText("Description is required")).toBeVisible();
    await expect(page).toHaveURL(/\/sell\/new$/);

    await page.getByLabel("Title").fill("ok");
    await page.getByLabel("Description").fill("too short");
    await expect(
      page.getByText("Title must be at least 3 characters"),
    ).toBeVisible();
    await expect(
      page.getByText("Description must be at least 20 characters"),
    ).toBeVisible();
    await checkA11y();
  });
});
