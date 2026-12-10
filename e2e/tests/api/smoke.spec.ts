import { listings, users } from "../../fixtures/data.ts";
import { expect, test } from "../../fixtures/test.ts";
import { loginViaApi } from "../../helpers/session.ts";

test.describe("API smoke", { tag: "@smoke" }, () => {
  test("health responds", async ({ api }) => {
    const response = await api.get("/health");
    expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({ status: "ok" });
  });

  test("listings return the seeded data", async ({ api }) => {
    const response = await api.get("/listings", {
      params: { limit: 50, sort: "newest" },
    });
    expect(response.ok()).toBe(true);
    const body = (await response.json()) as {
      listings: { id: string; title: string; images: unknown[] }[];
      total: number;
    };
    expect(body.total).toBe(listings.length);
    expect(body.listings.map((listing) => listing.title)).toEqual(
      listings.map((listing) => listing.title),
    );
    expect(body.listings[0]?.images.length).toBe(listings[0]?.images);
  });

  test("seeded users can log in", async ({ api }) => {
    for (const user of Object.values(users)) {
      const session = await loginViaApi(api, user);
      expect(session.user).toMatchObject({ id: user.id, role: user.role });
    }
  });
});
