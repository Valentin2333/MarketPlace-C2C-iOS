import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import {
  containsBlockedTerm,
  normalizeText,
} from "../src/moderation/filter.js";
import {
  ensureTestCategory,
  registerTestUser,
  resetDatabase,
  setEnv,
  type TestUser,
} from "./helpers.js";

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
});

function auth(user: TestUser): [string, string] {
  return ["Authorization", `Bearer ${user.accessToken}`];
}

describe("content filter matching (B16)", () => {
  it("normalises case, diacritics and spaced-out letters", () => {
    expect(normalizeText("Cocaïne!")).toBe(" cocaine ");
    expect(containsBlockedTerm("c.o.c.a.i.n.e for sale")).toBe(true);
    expect(containsBlockedTerm("Selling a HANDGUN")).toBe(true);
    expect(containsBlockedTerm("two handguns")).toBe(true);
  });

  it("does not match inside other words", () => {
    expect(containsBlockedTerm("A trifle bowl and a hammock")).toBe(false);
    expect(containsBlockedTerm("Glockenspiel for kids")).toBe(false);
  });

  it("leaves ambiguous terms to the owner's extra list", () => {
    for (const text of [
      "Water pistol for the beach",
      "Shotgun seat in the car",
      "Exhaust silencer for a Golf",
      "Counterfeit detector pen",
      "Tobacco pipe stand",
    ]) {
      expect(containsBlockedTerm(text)).toBe(text.includes("Tobacco"));
    }
  });

  it("adds CONTENT_FILTER_EXTRA_TERMS", () => {
    restore = setEnv({
      CONTENT_FILTER_EXTRA_TERMS: "rare parrot, ivory, pistol",
    });
    expect(containsBlockedTerm("Carved IVORY statue")).toBe(true);
    expect(containsBlockedTerm("rare  parrot")).toBe(true);
    expect(containsBlockedTerm("two pistols")).toBe(true);
  });
});

describe("content filter on writes (B16)", () => {
  let user: TestUser;
  let other: TestUser;
  let categoryId: number;
  let listingId: string;

  beforeEach(async () => {
    await resetDatabase();
    categoryId = await ensureTestCategory();
    user = await registerTestUser();
    other = await registerTestUser();
    const listing = await request(app)
      .post("/listings")
      .set(...auth(other))
      .send({
        title: "Bike",
        description: "",
        price: 50,
        city: "Sofia",
        categoryId,
      });
    listingId = listing.body.id;
  });

  function listing(overrides: Record<string, unknown>) {
    return {
      title: "Chair",
      description: "Wooden",
      price: 10,
      city: "Sofia",
      categoryId,
      ...overrides,
    };
  }

  it("rejects each filtered field with 400 CONTENT_REJECTED", async () => {
    restore = setEnv({ CONTENT_FILTER_ENABLED: "true" });

    const title = await request(app)
      .post("/listings")
      .set(...auth(user))
      .send(listing({ title: "Glock 19" }));
    expect(title.status).toBe(400);
    expect(title.body).toMatchObject({
      code: "CONTENT_REJECTED",
      field: "title",
    });

    const description = await request(app)
      .put(`/listings/${listingId}`)
      .set(...auth(other))
      .send(listing({ description: "Comes with ammunition" }));
    expect(description.status).toBe(400);
    expect(description.body.field).toBe("description");

    const weapons = await pool.query<{ id: number }>(
      "INSERT INTO categories (name, slug) VALUES ('Weapons', 'weapons') RETURNING id",
    );
    const category = await request(app)
      .post("/listings")
      .set(...auth(user))
      .send(listing({ categoryId: weapons.rows[0].id }));
    expect(category.status).toBe(400);
    expect(category.body.field).toBe("categoryId");

    const message = await request(app)
      .post(`/messages/${listingId}/${other.id}`)
      .set(...auth(user))
      .send({ body: "Want some cocaine?" });
    expect(message.status).toBe(400);
    expect(message.body).toEqual({
      error: "This message contains content that isn't allowed.",
      code: "CONTENT_REJECTED",
      field: "body",
    });

    const clean = await request(app)
      .post("/listings")
      .set(...auth(user))
      .send(listing({}));
    expect(clean.status).toBe(201);
  });

  it("lets everything through while the flag is off", async () => {
    restore = setEnv({ CONTENT_FILTER_ENABLED: undefined });
    const response = await request(app)
      .post("/listings")
      .set(...auth(user))
      .send(listing({ title: "Glock 19" }));
    expect(response.status).toBe(201);
  });
});
