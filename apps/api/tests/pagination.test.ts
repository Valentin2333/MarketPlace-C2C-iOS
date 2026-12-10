import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { encodeCursor, isRoundTripTimestamp } from "../src/http/cursor.js";
import {
  ensureTestCategory,
  registerTestUser,
  resetDatabase,
  type TestUser,
} from "./helpers.js";

const SAME_TIME = "2026-01-01T10:00:00.123456Z";

async function insertListings(
  user: TestUser,
  categoryId: number,
  count: number,
  options: { createdAt?: string; price?: (i: number) => number | null } = {},
): Promise<void> {
  await pool.query(
    `INSERT INTO listings (user_id, title, description, price, city, category_id, status, created_at)
     SELECT $1, 'Item ' || g, '', ($4::jsonb ->> (g - 1))::numeric, 'Sofia', $2, 'active',
            COALESCE($3::timestamptz, now() - (g || ' seconds')::interval)
     FROM generate_series(1, $5) AS g`,
    [
      user.id,
      categoryId,
      options.createdAt ?? null,
      JSON.stringify(
        Array.from({ length: count }, (_, i) => options.price?.(i) ?? 10),
      ),
      count,
    ],
  );
}

async function pageAllByCursor(query: string): Promise<{
  ids: string[];
  totals: (number | null)[];
}> {
  const ids: string[] = [];
  const totals: (number | null)[] = [];
  let cursor: string | null = null;
  for (let guard = 0; guard < 50; guard++) {
    const suffix = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
    const response = await request(app).get(
      `/listings?pagination=cursor&${query}${suffix}`,
    );
    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual([
      "listings",
      "nextCursor",
      "total",
    ]);
    ids.push(...response.body.listings.map((l: { id: string }) => l.id));
    totals.push(response.body.total);
    cursor = response.body.nextCursor;
    if (cursor === null) break;
  }
  return { ids, totals };
}

describe("listings pagination (B6)", () => {
  let user: TestUser;
  let categoryId: number;

  beforeEach(async () => {
    await resetDatabase();
    categoryId = await ensureTestCategory();
    user = await registerTestUser();
  });

  it("keeps the default limit at 1000 when limit is omitted (web relies on it)", async () => {
    await insertListings(user, categoryId, 1001);
    const response = await request(app).get("/listings");
    expect(response.status).toBe(200);
    expect(response.body.listings).toHaveLength(1000);
    expect(response.body.total).toBe(1001);
    expect(Object.keys(response.body).sort()).toEqual(["listings", "total"]);
  });

  it("pages 25 listings with identical created_at by offset without duplicates", async () => {
    await insertListings(user, categoryId, 25, { createdAt: SAME_TIME });

    const seen: string[] = [];
    for (const offset of [0, 10, 20]) {
      const response = await request(app).get(
        `/listings?limit=10&offset=${offset}`,
      );
      seen.push(...response.body.listings.map((l: { id: string }) => l.id));
      expect(response.body.total).toBe(offset === 0 ? 25 : null);
    }
    expect(seen).toHaveLength(25);
    expect(new Set(seen).size).toBe(25);
  });

  it("pages by cursor with no duplicates or gaps and total only on page one", async () => {
    await insertListings(user, categoryId, 25, { createdAt: SAME_TIME });

    const full = await request(app).get("/listings");
    const expected = full.body.listings.map((l: { id: string }) => l.id);

    const { ids, totals } = await pageAllByCursor("limit=10");
    expect(ids).toEqual(expected);
    expect(totals).toEqual([25, null, null]);
  });

  it("matches the unpaginated order for every sort, including null and equal prices", async () => {
    await insertListings(user, categoryId, 23, {
      price: (i) => (i % 5 === 0 ? null : (i % 3) * 10),
    });

    for (const sort of ["newest", "oldest", "price_asc", "price_desc"]) {
      const full = await request(app).get(`/listings?sort=${sort}`);
      const expected = full.body.listings.map((l: { id: string }) => l.id);
      const { ids } = await pageAllByCursor(`sort=${sort}&limit=4`);
      expect(ids).toEqual(expected);
    }
  });

  it("returns nextCursor null on the last page", async () => {
    await insertListings(user, categoryId, 3);
    const response = await request(app).get(
      "/listings?pagination=cursor&limit=3",
    );
    expect(response.body.listings).toHaveLength(3);
    expect(response.body.nextCursor).toBeNull();
  });

  it("rejects a malformed cursor or one from another sort with 400", async () => {
    for (const cursor of ["not-base64-json", "e30"]) {
      const response = await request(app).get(
        `/listings?pagination=cursor&cursor=${cursor}`,
      );
      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: "Invalid cursor" });
    }

    await insertListings(user, categoryId, 3);
    const first = await request(app).get(
      "/listings?pagination=cursor&limit=1&sort=newest",
    );
    const mismatch = await request(app).get(
      `/listings?pagination=cursor&sort=price_asc&cursor=${first.body.nextCursor}`,
    );
    expect(mismatch.status).toBe(400);
    expect(mismatch.body).toEqual({ error: "Invalid cursor" });
  });
});

describe("thread pagination (B6)", () => {
  it("returns older pages ascending with nextCursor, and the full thread without limit", async () => {
    await resetDatabase();
    const categoryId = await ensureTestCategory();
    const seller = await registerTestUser();
    const buyer = await registerTestUser();
    const listing = await request(app)
      .post("/listings")
      .set("Authorization", `Bearer ${seller.accessToken}`)
      .send({
        title: "Bike",
        description: "",
        price: 50,
        city: "Sofia",
        categoryId,
      });
    const listingId = listing.body.id as string;

    await pool.query(
      `INSERT INTO messages (listing_id, sender_id, receiver_id, body, created_at)
       SELECT $1, $2, $3, 'msg ' || g,
              CASE WHEN g <= 12 THEN $4::timestamptz ELSE $4::timestamptz + (g || ' seconds')::interval END
       FROM generate_series(1, 25) AS g`,
      [listingId, buyer.id, seller.id, SAME_TIME],
    );

    const auth = ["Authorization", `Bearer ${seller.accessToken}`] as const;
    const full = await request(app)
      .get(`/messages/${listingId}/${buyer.id}`)
      .set(...auth);
    expect(Object.keys(full.body)).toEqual(["messages"]);
    const expected = full.body.messages.map((m: { id: string }) => m.id);
    expect(expected).toHaveLength(25);

    const pages: string[][] = [];
    let before: string | null = null;
    for (let guard = 0; guard < 10; guard++) {
      const suffix: string = before
        ? `&before=${encodeURIComponent(before)}`
        : "";
      const response: request.Response = await request(app)
        .get(`/messages/${listingId}/${buyer.id}?limit=10${suffix}`)
        .set(...auth);
      expect(response.status).toBe(200);
      const times = response.body.messages.map((m: { created_at: string }) =>
        Date.parse(m.created_at),
      );
      expect([...times].sort((a, b) => a - b)).toEqual(times);
      pages.unshift(response.body.messages.map((m: { id: string }) => m.id));
      before = response.body.nextCursor;
      if (before === null) break;
    }

    expect(pages.map((page) => page.length)).toEqual([5, 10, 10]);
    expect(pages.flat()).toEqual(expected);

    const bad = await request(app)
      .get(`/messages/${listingId}/${buyer.id}?limit=10&before=garbage`)
      .set(...auth);
    expect(bad.status).toBe(400);
    expect(bad.body).toEqual({ error: "Invalid cursor" });
  });
});

describe("cursor timestamps must round-trip as ISO (L6)", () => {
  const id = "00000000-0000-4000-8000-000000000000";

  it.each([
    "2026-02-30T10:00:00Z",
    "2026-12-10 10:00:00+00:00",
    "2026-12-10T25:00:00Z",
    "2026-12-10T10:00:00.1234567Z",
    "2026-12-10T10:00:00+15:00",
    "yesterday",
    "10000-01-01T00:00:00Z",
  ])("rejects %s with 400", async (value) => {
    const cursor = encodeCursor("newest", { value, id });
    const response = await request(app).get(
      `/listings?pagination=cursor&cursor=${cursor}`,
    );
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Invalid cursor" });
  });

  it("accepts the microsecond timestamps the server emits", async () => {
    for (const value of [
      "2026-01-01T10:00:00.123456+00:00",
      "2026-01-01T10:00:00Z",
      "2026-01-01T12:00:00.5+02:00",
    ]) {
      expect(isRoundTripTimestamp(value)).toBe(true);
      const cursor = encodeCursor("newest", { value, id });
      const response = await request(app).get(
        `/listings?pagination=cursor&cursor=${cursor}`,
      );
      expect(response.status).toBe(200);
    }
  });
});
