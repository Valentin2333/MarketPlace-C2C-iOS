import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import express from "express";
import app from "../src/app.js";
import { errorHandler } from "../src/http/errors.js";
import { pool } from "../src/db/pool.js";
import {
  ensureTestCategory,
  makeAdmin,
  registerTestUser,
  resetDatabase,
  type TestUser,
} from "./helpers.js";

function auth(user: TestUser): [string, string] {
  return ["Authorization", `Bearer ${user.accessToken}`];
}

async function createListing(user: TestUser, categoryId: number) {
  const response = await request(app)
    .post("/listings")
    .set(...auth(user))
    .send({
      title: "Lamp",
      description: "Desk lamp",
      price: 10,
      city: "Sofia",
      categoryId,
    });
  expect(response.status).toBe(201);
  return response.body.id as string;
}

describe("status-code hygiene (B7)", () => {
  let user: TestUser;
  let categoryId: number;

  beforeEach(async () => {
    await resetDatabase();
    categoryId = await ensureTestCategory();
    user = await registerTestUser();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 400 for a malformed JSON body and never logs the body", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await request(app)
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":"a@b.co","password":"hunter2-secret"');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Malformed JSON body" });
    const logged = JSON.stringify(errorLog.mock.calls);
    expect(logged).not.toContain("hunter2-secret");
  });

  it("returns 413 for a JSON body over 100 kB", async () => {
    const response = await request(app)
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ email: "a@b.co", password: "x".repeat(120_000) }));

    expect(response.status).toBe(413);
    expect(response.body).toEqual({ error: "Request body too large" });
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const response = await request(app).get("/does-not-exist");
    expect(response.status).toBe(404);
    expect(response.headers["content-type"]).toMatch(/application\/json/);
    expect(response.body).toEqual({ error: "Not found" });
  });

  it("returns 404 with the route's message for non-UUID ids", async () => {
    const admin = await registerTestUser();
    await makeAdmin(admin.id);
    const adminLogin = await request(app)
      .post("/auth/refresh")
      .send({ refreshToken: admin.refreshToken });
    const adminAuth: [string, string] = [
      "Authorization",
      `Bearer ${adminLogin.body.accessToken}`,
    ];

    const cases: [request.Test, string][] = [
      [request(app).get("/listings/not-a-uuid"), "Listing not found"],
      [request(app).get("/users/not-a-uuid"), "User not found"],
      [request(app).get("/users/me"), "User not found"],
      [
        request(app)
          .get(`/messages/not-a-uuid/${user.id}`)
          .set(...auth(user)),
        "Listing not found",
      ],
      [
        request(app)
          .get(`/messages/${randomUUID()}/nope`)
          .set(...auth(user)),
        "User not found",
      ],
      [
        request(app)
          .post("/favorites/not-a-uuid")
          .set(...auth(user)),
        "Listing not found",
      ],
      [
        request(app)
          .get("/admin/reports/not-a-uuid")
          .set(...adminAuth),
        "Listing not found",
      ],
      [
        request(app)
          .get("/admin/user-reports/not-a-uuid")
          .set(...adminAuth),
        "User not found",
      ],
    ];

    for (const [pending, message] of cases) {
      const response = await pending;
      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: message });
    }
  });

  it("maps foreign-key violations to 404", async () => {
    const listingId = await createListing(user, categoryId);
    const other = await registerTestUser();

    const favorite = await request(app)
      .post(`/favorites/${randomUUID()}`)
      .set(...auth(user));
    expect(favorite.status).toBe(404);
    expect(favorite.body).toEqual({ error: "Listing not found" });

    const noListing = await request(app)
      .post(`/messages/${randomUUID()}/${other.id}`)
      .set(...auth(user))
      .send({ body: "hi" });
    expect(noListing.status).toBe(404);
    expect(noListing.body).toEqual({ error: "Listing not found" });

    const noUser = await request(app)
      .post(`/messages/${listingId}/${randomUUID()}`)
      .set(...auth(user))
      .send({ body: "hi" });
    expect(noUser.status).toBe(404);
    expect(noUser.body).toEqual({ error: "User not found" });

    const report = await request(app)
      .post(`/listings/${randomUUID()}/reports`)
      .set(...auth(user))
      .send({ reason: "scam" });
    expect(report.status).toBe(404);
    expect(report.body).toEqual({ error: "Listing not found" });

    const userReport = await request(app)
      .post(`/users/${randomUUID()}/reports`)
      .set(...auth(user))
      .send({ reason: "scam" });
    expect(userReport.status).toBe(404);
    expect(userReport.body).toEqual({ error: "User not found" });

    const badCategory = await request(app)
      .post("/listings")
      .set(...auth(user))
      .send({
        title: "Lamp",
        description: "",
        price: 1,
        city: "Sofia",
        categoryId: 999999,
      });
    expect(badCategory.status).toBe(400);
    expect(badCategory.body).toEqual({ error: "Invalid listing data" });
  });

  it("maps a bad listing-report reason to 400 with the allowed list", async () => {
    const listingId = await createListing(user, categoryId);
    const response = await request(app)
      .post(`/listings/${listingId}/reports`)
      .set(...auth(user))
      .send({ reason: "spam" });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: "reason must be one of: illegal, scam, inappropriate, other",
    });
  });

  it("rejects negative or fractional numeric query parameters", async () => {
    for (const [query, name] of [
      ["limit=-1", "limit"],
      ["limit=2.5", "limit"],
      ["offset=-3", "offset"],
      ["offset=1.5", "offset"],
      ["category=1.5", "category"],
      ["category=-2", "category"],
    ]) {
      const response = await request(app).get(`/listings?${query}`);
      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: `Invalid query parameter: ${name}`,
      });
    }
  });

  it("keeps ignoring non-numeric query parameters as before", async () => {
    await createListing(user, categoryId);
    const response = await request(app).get(
      "/listings?limit=abc&offset=xyz&category=all&min=low",
    );
    expect(response.status).toBe(200);
    expect(response.body.listings).toHaveLength(1);
    expect(response.body.total).toBe(1);
  });

  it("rejects userId=me (no alias) and non-UUID ids with 400", async () => {
    const me = await request(app).get("/listings?userId=me");
    expect(me.status).toBe(400);
    expect(me.body).toEqual({ error: "Invalid query parameter: userId" });

    const ids = await request(app).get(`/listings?ids=${randomUUID()},nope`);
    expect(ids.status).toBe(400);
    expect(ids.body).toEqual({ error: "Invalid query parameter: ids" });

    const listingId = await createListing(user, categoryId);
    const real = await request(app).get(`/listings?userId=${user.id}`);
    expect(real.status).toBe(200);
    expect(real.body.listings.map((l: { id: string }) => l.id)).toEqual([
      listingId,
    ]);
  });

  it("rejects a negative admin users limit with 400", async () => {
    await makeAdmin(user.id);
    const refreshed = await request(app)
      .post("/auth/refresh")
      .send({ refreshToken: user.refreshToken });
    const response = await request(app)
      .get("/admin/users?limit=-5")
      .set("Authorization", `Bearer ${refreshed.body.accessToken}`);
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Invalid query parameter: limit" });
  });

  it("logs only a redacted summary for unexpected errors", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = Object.assign(new Error("boom"), {
      detail: "Key (email)=(secret@example.com) already exists.",
    });
    vi.spyOn(pool, "query").mockRejectedValueOnce(failure as never);

    const response = await request(app).get("/categories");
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: "Internal server error" });
    expect(errorLog).toHaveBeenCalledWith({
      name: "Error",
      message: "boom",
      code: undefined,
      route: "/categories/",
      status: 500,
    });
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain(
      "secret@example.com",
    );
  });
});

describe("GET /health?deep=1 (BC-16)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps the plain health check unchanged", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("checks the database when deep=1", async () => {
    const response = await request(app).get("/health?deep=1");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok", db: "ok" });
  });

  it("returns 503 degraded when the database fails", async () => {
    vi.spyOn(pool, "query").mockRejectedValueOnce(new Error("down") as never);
    const response = await request(app).get("/health?deep=1");
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: "degraded", db: "error" });
  });
});

describe("pg date/time errors (L6)", () => {
  it.each(["22007", "22008"])("maps %s to 400", async (code) => {
    const probe = express();
    probe.get("/", () => {
      throw Object.assign(new Error("date/time field value out of range"), {
        code,
        severity: "ERROR",
      });
    });
    probe.use(errorHandler);
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = await request(probe).get("/");
    errorLog.mockRestore();
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: "Invalid input" });
  });
});
