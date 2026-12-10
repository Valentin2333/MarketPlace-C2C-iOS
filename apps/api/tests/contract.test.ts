import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { Response } from "supertest";
import {
  adminUsersResponseSchema,
  apiErrorBodySchema,
  authResponseSchema,
  authUserResponseSchema,
  categoriesResponseSchema,
  citiesResponseSchema,
  conversationsResponseSchema,
  createdIdSchema,
  deepHealthResponseSchema,
  favoriteIdsSchema,
  healthResponseSchema,
  listingDetailResponseSchema,
  listingReportDetailSchema,
  listingReportGroupsResponseSchema,
  listingsPageSchema,
  messageResponseSchema,
  messagesResponseSchema,
  publicUserResponseSchema,
  tokenPairSchema,
  toStrictSchema,
  turnstileVerifyResponseSchema,
  unreadResponseSchema,
  uploadResponseSchema,
  userReportDetailSchema,
  userReportGroupsResponseSchema,
} from "@marketplace/shared";
import { configResponseSchema } from "@marketplace/shared/planned";
import app from "../src/app.js";
import { verifyGoogleIdToken } from "../src/auth/google.js";
import { sendEmail } from "../src/email/gmail.js";
import {
  ensureTestCategory,
  makeAdmin,
  registerTestUser,
  resetDatabase,
  type TestUser,
} from "./helpers.js";

vi.mock("../src/auth/google.js", () => ({
  verifyGoogleIdToken: vi.fn(),
}));

vi.mock("../src/storage/r2.js", () => ({
  r2Client: { send: vi.fn().mockResolvedValue({}) },
  R2_BUCKET_NAME: "dummy",
  R2_PUBLIC_URL: "https://pub-dummy.r2.dev",
}));

type Schema = Parameters<typeof toStrictSchema>[0];

function expectContract(schema: Schema, response: Response): void {
  const result = toStrictSchema(schema).safeParse(response.body);
  if (!result.success) {
    const issues = result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(
      `Contract mismatch (HTTP ${response.status}):\n${issues.join("\n")}\nBody: ${JSON.stringify(response.body)}`,
    );
  }
}

function expectError(response: Response, status: number): void {
  expect(response.status).toBe(status);
  expect(response.headers["content-type"]).toMatch(/application\/json/);
  expectContract(apiErrorBodySchema, response);
}

function expectEmpty(response: Response, status: number): void {
  expect(response.status).toBe(status);
  expect(response.text ?? "").toBe("");
}

function bearer(user: { accessToken: string }): [string, string] {
  return ["Authorization", `Bearer ${user.accessToken}`];
}

async function promoteToAdmin(user: TestUser): Promise<TestUser> {
  await makeAdmin(user.id);
  const refreshed = await request(app)
    .post("/auth/refresh")
    .send({ refreshToken: user.refreshToken });
  return { ...user, ...refreshed.body };
}

async function createListing(
  user: TestUser,
  categoryId: number,
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const response = await request(app)
    .post("/listings")
    .set(...bearer(user))
    .send({
      title: "Old bicycle",
      description: "Barely used, new tyres",
      price: 120.5,
      city: "Sofia",
      categoryId,
      images: [
        { url: "https://pub-dummy.r2.dev/a/1.jpg", position: 0 },
        { url: "https://pub-dummy.r2.dev/a/2.jpg", position: 1 },
      ],
      ...overrides,
    });
  expect(response.status).toBe(201);
  expectContract(createdIdSchema, response);
  return response.body.id;
}

function lastEmailToken(): string {
  const calls = vi.mocked(sendEmail).mock.calls;
  const html = calls[calls.length - 1][0].html;
  const href = html.match(/href="([^"]+)"/)?.[1] ?? "";
  return new URL(href).searchParams.get("token") ?? "";
}

describe("API contract (strict @marketplace/shared schemas)", () => {
  let categoryId: number;

  beforeEach(async () => {
    await resetDatabase();
    categoryId = await ensureTestCategory();
    vi.mocked(sendEmail).mockClear();
  });

  describe("system", () => {
    it("rejects fields the schemas don't know about", () => {
      const strict = toStrictSchema(listingsPageSchema);
      expect(
        strict.safeParse({ listings: [], total: 0, extra: true }).success,
      ).toBe(false);
      expect(strict.safeParse({ listings: [], total: 0 }).success).toBe(true);
    });

    it("GET /health", async () => {
      const response = await request(app).get("/health");
      expect(response.status).toBe(200);
      expectContract(healthResponseSchema, response);
    });

    it("GET /health?deep=1 and the JSON 404", async () => {
      const deep = await request(app).get("/health?deep=1");
      expect(deep.status).toBe(200);
      expectContract(deepHealthResponseSchema, deep);

      expectError(await request(app).get("/no-such-route"), 404);
    });

    it("GET /config", async () => {
      const response = await request(app).get("/config");
      expect(response.status).toBe(200);
      expectContract(configResponseSchema, response);
    });

    it("POST /turnstile/verify without a secret", async () => {
      const response = await request(app)
        .post("/turnstile/verify")
        .send({ token: "x" });
      expect(response.status).toBe(200);
      expectContract(turnstileVerifyResponseSchema, response);
    });
  });

  describe("auth", () => {
    it("register, verify, login, me, refresh and logout", async () => {
      const email = `contract.${Date.now()}@example.com`;
      const register = await request(app)
        .post("/auth/register")
        .send({ email, password: "password123", name: "Maria" });
      expect(register.status).toBe(201);
      expectContract(authUserResponseSchema, register);
      expect(register.body.user.emailVerified).toBe(false);

      const notVerified = await request(app)
        .post("/auth/login")
        .send({ email, password: "password123" });
      expectError(notVerified, 403);
      expect(notVerified.body.code).toBe("EMAIL_NOT_VERIFIED");

      const verify = await request(app)
        .post("/auth/verify-email/confirm")
        .send({ token: lastEmailToken() });
      expect(verify.status).toBe(200);
      expectContract(authResponseSchema, verify);

      const login = await request(app)
        .post("/auth/login")
        .send({ email, password: "password123" });
      expect(login.status).toBe(200);
      expectContract(authResponseSchema, login);

      const me = await request(app)
        .get("/auth/me")
        .set(...bearer(login.body));
      expect(me.status).toBe(200);
      expectContract(authUserResponseSchema, me);

      const refresh = await request(app)
        .post("/auth/refresh")
        .send({ refreshToken: login.body.refreshToken });
      expect(refresh.status).toBe(200);
      expectContract(tokenPairSchema, refresh);

      expectEmpty(
        await request(app)
          .post("/auth/logout")
          .send({ refreshToken: refresh.body.refreshToken }),
        204,
      );
      expectEmpty(await request(app).post("/auth/logout").send({}), 204);
    });

    it("Google sign-in", async () => {
      vi.mocked(verifyGoogleIdToken).mockResolvedValue({
        googleId: "google-contract",
        email: "google.contract@example.com",
        emailVerified: true,
        name: "Google User",
        picture: "https://example.com/p.jpg",
      });
      const response = await request(app)
        .post("/auth/google")
        .send({ credential: "id-token" });
      expect(response.status).toBe(200);
      expectContract(authResponseSchema, response);
    });

    it("password reset and verification resend return empty 204s", async () => {
      const user = await registerTestUser();
      expectEmpty(
        await request(app)
          .post("/auth/password-reset/request")
          .send({ email: user.email }),
        204,
      );
      expectEmpty(
        await request(app)
          .post("/auth/password-reset/confirm")
          .send({ token: lastEmailToken(), password: "newpassword1" }),
        204,
      );
      expectEmpty(
        await request(app)
          .post("/auth/verify-email/resend")
          .send({ email: user.email }),
        204,
      );
    });

    it("auth errors use the { error, code? } body", async () => {
      const user = await registerTestUser();
      expectError(
        await request(app)
          .post("/auth/login")
          .send({ email: user.email, password: "wrong-password" }),
        401,
      );
      expectError(
        await request(app)
          .post("/auth/register")
          .send({ email: user.email, password: "password123" }),
        409,
      );
      expectError(
        await request(app)
          .post("/auth/register")
          .send({ email: "nope", password: "password123" }),
        400,
      );
      expectError(
        await request(app)
          .post("/auth/refresh")
          .send({ refreshToken: "not-a-token" }),
        401,
      );
      expectError(await request(app).get("/auth/me"), 401);
      expectError(
        await request(app)
          .get("/auth/me")
          .set("Authorization", "Bearer garbage"),
        401,
      );
      vi.mocked(verifyGoogleIdToken).mockRejectedValue(new Error("bad"));
      expectError(
        await request(app).post("/auth/google").send({ credential: "x" }),
        401,
      );
    });
  });

  describe("listings, categories and cities", () => {
    it("list, detail, create, update and delete", async () => {
      const seller = await registerTestUser({ name: "Seller" });
      const id = await createListing(seller, categoryId);
      await createListing(seller, categoryId, {
        title: "Lamp",
        price: 15,
        city: "Varna",
        images: undefined,
      });

      const first = await request(app).get("/listings").query({
        limit: 20,
        offset: 0,
        sort: "newest",
      });
      expect(first.status).toBe(200);
      expectContract(listingsPageSchema, first);
      expect(first.body.total).toBe(2);

      const second = await request(app)
        .get("/listings")
        .query({ limit: 1, offset: 1 });
      expectContract(listingsPageSchema, second);
      expect(second.body.total).toBeNull();

      const filtered = await request(app).get("/listings").query({
        q: "bicycle",
        category: categoryId,
        city: "Sofia",
        min: 100,
        max: 200,
        sort: "price_asc",
        limit: 20,
      });
      expectContract(listingsPageSchema, filtered);
      expect(filtered.body.listings).toHaveLength(1);

      const byUser = await request(app)
        .get("/listings")
        .query({ userId: seller.id, sort: "newest", limit: 20 });
      expectContract(listingsPageSchema, byUser);

      const byIds = await request(app)
        .get("/listings")
        .query({ ids: id, limit: 20 });
      expectContract(listingsPageSchema, byIds);

      const detail = await request(app).get(`/listings/${id}`);
      expect(detail.status).toBe(200);
      expectContract(listingDetailResponseSchema, detail);

      expectEmpty(
        await request(app)
          .put(`/listings/${id}`)
          .set(...bearer(seller))
          .send({
            title: "Old bicycle, red",
            description: "Barely used",
            price: 110,
            city: "Sofia",
            categoryId,
          }),
        204,
      );

      const other = await registerTestUser();
      expectError(
        await request(app)
          .put(`/listings/${id}`)
          .set(...bearer(other))
          .send({
            title: "x",
            description: "x",
            price: 1,
            city: "x",
            categoryId,
          }),
        403,
      );
      expectError(
        await request(app)
          .post("/listings")
          .set(...bearer(seller))
          .send({ title: "" }),
        400,
      );

      expectEmpty(
        await request(app)
          .delete(`/listings/${id}`)
          .set(...bearer(seller)),
        204,
      );
      expectError(await request(app).get(`/listings/${id}`), 404);
    });

    it("a listing without images and with an empty description", async () => {
      const seller = await registerTestUser();
      const id = await createListing(seller, categoryId, {
        description: "",
        images: [],
      });
      const detail = await request(app).get(`/listings/${id}`);
      expectContract(listingDetailResponseSchema, detail);
      expect(detail.body.listing.images).toEqual([]);
    });

    it("GET /categories and GET /listings/cities", async () => {
      const seller = await registerTestUser();
      await createListing(seller, categoryId);
      const categories = await request(app).get("/categories");
      expect(categories.status).toBe(200);
      expectContract(categoriesResponseSchema, categories);

      const cities = await request(app).get("/listings/cities");
      expect(cities.status).toBe(200);
      expectContract(citiesResponseSchema, cities);
      expect(cities.body.cities).toEqual(["Sofia"]);
    });

    it("listing reports", async () => {
      const seller = await registerTestUser();
      const reporter = await registerTestUser();
      const id = await createListing(seller, categoryId);
      expectEmpty(
        await request(app)
          .post(`/listings/${id}/reports`)
          .set(...bearer(reporter))
          .send({ reason: "scam" }),
        201,
      );
      expectError(
        await request(app)
          .post(`/listings/${id}/reports`)
          .set(...bearer(reporter))
          .send({ reason: "scam" }),
        409,
      );
      expectError(
        await request(app)
          .post(`/listings/${id}/reports`)
          .set(...bearer(reporter))
          .send({}),
        400,
      );
    });
  });

  describe("users and uploads", () => {
    it("public profile, profile update, report and account deletion", async () => {
      const user = await registerTestUser({ name: "Maria" });
      const reporter = await registerTestUser();

      const profile = await request(app).get(`/users/${user.id}`);
      expect(profile.status).toBe(200);
      expectContract(publicUserResponseSchema, profile);

      const updated = await request(app)
        .patch("/users/me")
        .set(...bearer(user))
        .send({
          name: "Maria K",
          city: "Plovdiv",
          avatarUrl: "https://pub-dummy.r2.dev/a/avatar.jpg",
        });
      expect(updated.status).toBe(200);
      expectContract(publicUserResponseSchema, updated);

      const cleared = await request(app)
        .patch("/users/me")
        .set(...bearer(user))
        .send({ city: null });
      expectContract(publicUserResponseSchema, cleared);
      expect(cleared.body.user.city).toBeNull();

      expectError(
        await request(app)
          .patch("/users/me")
          .set(...bearer(user))
          .send({ name: " " }),
        400,
      );

      expectEmpty(
        await request(app)
          .post(`/users/${user.id}/reports`)
          .set(...bearer(reporter))
          .send({ reason: "harassment" }),
        201,
      );
      expectError(
        await request(app)
          .post(`/users/${user.id}/reports`)
          .set(...bearer(reporter))
          .send({ reason: "harassment" }),
        409,
      );

      expectEmpty(
        await request(app)
          .delete("/users/me")
          .set(...bearer(user)),
        204,
      );
      expectError(await request(app).get(`/users/${user.id}`), 404);
    });

    it("POST and DELETE /uploads", async () => {
      const user = await registerTestUser();
      const upload = await request(app)
        .post("/uploads")
        .set(...bearer(user))
        .attach("file", Buffer.from([0xff, 0xd8, 0xff, 0xd9]), {
          filename: "photo.jpg",
          contentType: "image/jpeg",
        });
      expect(upload.status).toBe(201);
      expectContract(uploadResponseSchema, upload);

      expectError(
        await request(app)
          .post("/uploads")
          .set(...bearer(user)),
        400,
      );

      expectEmpty(
        await request(app)
          .delete("/uploads")
          .set(...bearer(user))
          .send({ urls: [upload.body.url] }),
        204,
      );
      expectError(
        await request(app)
          .delete("/uploads")
          .set(...bearer(user))
          .send({ urls: "nope" }),
        400,
      );
    });
  });

  describe("favorites", () => {
    it("add, list and remove", async () => {
      const seller = await registerTestUser();
      const buyer = await registerTestUser();
      const id = await createListing(seller, categoryId);

      expectEmpty(
        await request(app)
          .post(`/favorites/${id}`)
          .set(...bearer(buyer)),
        204,
      );
      expectEmpty(
        await request(app)
          .post(`/favorites/${id}`)
          .set(...bearer(buyer)),
        204,
      );
      const list = await request(app)
        .get("/favorites")
        .set(...bearer(buyer));
      expect(list.status).toBe(200);
      expectContract(favoriteIdsSchema, list);
      expect(list.body.listingIds).toEqual([id]);

      expectEmpty(
        await request(app)
          .delete(`/favorites/${id}`)
          .set(...bearer(buyer)),
        204,
      );
      expectError(await request(app).get("/favorites"), 401);
    });
  });

  describe("messages", () => {
    it("send, thread, conversations, unread, read and delete", async () => {
      const seller = await registerTestUser({ name: "Seller" });
      const buyer = await registerTestUser();
      const id = await createListing(seller, categoryId);

      const sent = await request(app)
        .post(`/messages/${id}/${seller.id}`)
        .set(...bearer(buyer))
        .send({ body: "Is it still available?" });
      expect(sent.status).toBe(201);
      expectContract(messageResponseSchema, sent);

      const reply = await request(app)
        .post(`/messages/${id}/${buyer.id}`)
        .set(...bearer(seller))
        .send({ body: "Yes" });
      expectContract(messageResponseSchema, reply);

      const thread = await request(app)
        .get(`/messages/${id}/${seller.id}`)
        .set(...bearer(buyer));
      expect(thread.status).toBe(200);
      expectContract(messagesResponseSchema, thread);
      expect(thread.body.messages).toHaveLength(2);

      const conversations = await request(app)
        .get("/messages/conversations")
        .set(...bearer(seller));
      expect(conversations.status).toBe(200);
      expectContract(conversationsResponseSchema, conversations);
      expect(conversations.body.conversations[0].listing.imageUrl).toBe(
        "https://pub-dummy.r2.dev/a/1.jpg",
      );

      const unread = await request(app)
        .get("/messages/unread")
        .set(...bearer(seller));
      expect(unread.status).toBe(200);
      expectContract(unreadResponseSchema, unread);
      expect(unread.body.unread).toHaveLength(1);

      expectEmpty(
        await request(app)
          .patch(`/messages/${id}/${buyer.id}/read`)
          .set(...bearer(seller)),
        204,
      );
      const read = await request(app)
        .get(`/messages/${id}/${seller.id}`)
        .set(...bearer(buyer));
      expectContract(messagesResponseSchema, read);
      expect(read.body.messages[0].read_at).not.toBeNull();

      expectEmpty(
        await request(app)
          .delete(`/messages/${id}/${seller.id}`)
          .set(...bearer(buyer)),
        204,
      );
      const afterDelete = await request(app)
        .get("/messages/conversations")
        .set(...bearer(buyer));
      expectContract(conversationsResponseSchema, afterDelete);
      expect(afterDelete.body.conversations).toEqual([]);

      expectError(
        await request(app)
          .post(`/messages/${id}/${buyer.id}`)
          .set(...bearer(buyer))
          .send({ body: "me" }),
        400,
      );
      expectError(
        await request(app)
          .post(`/messages/${id}/${seller.id}`)
          .set(...bearer(buyer))
          .send({ body: "  " }),
        400,
      );
    });

    it("conversation rows for a listing without photos", async () => {
      const seller = await registerTestUser();
      const buyer = await registerTestUser();
      const id = await createListing(seller, categoryId, { images: [] });
      await request(app)
        .post(`/messages/${id}/${seller.id}`)
        .set(...bearer(buyer))
        .send({ body: "Hi" });
      const conversations = await request(app)
        .get("/messages/conversations")
        .set(...bearer(buyer));
      expectContract(conversationsResponseSchema, conversations);
      expect(conversations.body.conversations[0].listing.imageUrl).toBeNull();
    });
  });

  describe("admin", () => {
    it("user lists, search and role changes", async () => {
      const admin = await promoteToAdmin(await registerTestUser());
      const target = await registerTestUser();

      const users = await request(app)
        .get("/admin/users")
        .query({ filter: "all", limit: 20, offset: 0 })
        .set(...bearer(admin));
      expect(users.status).toBe(200);
      expectContract(adminUsersResponseSchema, users);

      const search = await request(app)
        .get("/admin/users/search")
        .query({ q: "example", filter: "all" })
        .set(...bearer(admin));
      expectContract(adminUsersResponseSchema, search);

      const banned = await request(app)
        .patch(`/users/${target.id}/role`)
        .set(...bearer(admin))
        .send({ role: "banned" });
      expect(banned.status).toBe(200);
      expectContract(publicUserResponseSchema, banned);
      expect(banned.body.user.role).toBe("banned");

      const bannedList = await request(app)
        .get("/admin/users")
        .query({ filter: "banned", limit: 20 })
        .set(...bearer(admin));
      expectContract(adminUsersResponseSchema, bannedList);
      expect(bannedList.body.users).toHaveLength(1);

      expectError(
        await request(app)
          .patch(`/users/${admin.id}/role`)
          .set(...bearer(admin))
          .send({ role: "banned" }),
        400,
      );
      expectError(
        await request(app)
          .get("/admin/users")
          .set(...bearer(target)),
        403,
      );
    });

    it("listing and user report queues", async () => {
      const admin = await promoteToAdmin(await registerTestUser());
      const seller = await registerTestUser({ name: "Seller" });
      const reporter = await registerTestUser();
      const id = await createListing(seller, categoryId);
      await request(app)
        .post(`/listings/${id}/reports`)
        .set(...bearer(reporter))
        .send({ reason: "illegal" });
      await request(app)
        .post(`/users/${seller.id}/reports`)
        .set(...bearer(reporter))
        .send({ reason: "fake_profile" });

      const listingReports = await request(app)
        .get("/admin/reports")
        .set(...bearer(admin));
      expect(listingReports.status).toBe(200);
      expectContract(listingReportGroupsResponseSchema, listingReports);
      expect(listingReports.body.reports).toHaveLength(1);

      const listingDetail = await request(app)
        .get(`/admin/reports/${id}`)
        .set(...bearer(admin));
      expectContract(listingReportDetailSchema, listingDetail);

      const userReports = await request(app)
        .get("/admin/user-reports")
        .set(...bearer(admin));
      expectContract(userReportGroupsResponseSchema, userReports);

      const userDetail = await request(app)
        .get(`/admin/user-reports/${seller.id}`)
        .set(...bearer(admin));
      expectContract(userReportDetailSchema, userDetail);

      expectEmpty(
        await request(app)
          .patch(`/admin/reports/${id}/seen`)
          .set(...bearer(admin)),
        204,
      );
      expectEmpty(
        await request(app)
          .delete(`/admin/reports/${id}`)
          .set(...bearer(admin)),
        204,
      );
      expectEmpty(
        await request(app)
          .patch(`/admin/user-reports/${seller.id}/seen`)
          .set(...bearer(admin)),
        204,
      );
      expectEmpty(
        await request(app)
          .delete(`/admin/user-reports/${seller.id}`)
          .set(...bearer(admin)),
        204,
      );

      const dismissed = await request(app)
        .get(`/admin/reports/${id}`)
        .set(...bearer(admin));
      expectContract(listingReportDetailSchema, dismissed);
      expect(dismissed.body.reports).toEqual([]);

      await request(app)
        .delete(`/listings/${id}`)
        .set(...bearer(seller));
      const gone = await request(app)
        .get(`/admin/reports/${id}`)
        .set(...bearer(admin));
      expectContract(listingReportDetailSchema, gone);
      expect(gone.body.listing).toBeNull();
    });
  });

  describe("cursor pages", () => {
    it("GET /listings in cursor mode, first, middle and last page", async () => {
      const seller = await registerTestUser();
      for (const title of ["One", "Two", "Three"]) {
        await createListing(seller, categoryId, { title, images: undefined });
      }

      const first = await request(app)
        .get("/listings")
        .query({ pagination: "cursor", limit: 2 });
      expect(first.status).toBe(200);
      expectContract(listingsPageSchema, first);
      expect(first.body.total).toBe(3);
      expect(typeof first.body.nextCursor).toBe("string");

      const last = await request(app)
        .get("/listings")
        .query({ cursor: first.body.nextCursor, limit: 2 });
      expect(last.status).toBe(200);
      expectContract(listingsPageSchema, last);
      expect(last.body.total).toBeNull();
      expect(last.body.nextCursor).toBeNull();

      const offsetMode = await request(app)
        .get("/listings")
        .query({ limit: 2 });
      expectContract(listingsPageSchema, offsetMode);
      expect("nextCursor" in offsetMode.body).toBe(false);

      expectError(
        await request(app)
          .get("/listings")
          .query({ pagination: "cursor", cursor: "garbage" }),
        400,
      );
    });

    it("GET /messages/:listingId/:otherId with limit and before", async () => {
      const seller = await registerTestUser();
      const buyer = await registerTestUser();
      const id = await createListing(seller, categoryId);
      for (const body of ["a", "b", "c"]) {
        await request(app)
          .post(`/messages/${id}/${seller.id}`)
          .set(...bearer(buyer))
          .send({ body });
      }

      const newest = await request(app)
        .get(`/messages/${id}/${seller.id}`)
        .query({ limit: 2 })
        .set(...bearer(buyer));
      expect(newest.status).toBe(200);
      expectContract(messagesResponseSchema, newest);
      expect(newest.body.messages.map((m: { body: string }) => m.body)).toEqual(
        ["b", "c"],
      );
      expect(typeof newest.body.nextCursor).toBe("string");

      const oldest = await request(app)
        .get(`/messages/${id}/${seller.id}`)
        .query({ limit: 2, before: newest.body.nextCursor })
        .set(...bearer(buyer));
      expectContract(messagesResponseSchema, oldest);
      expect(oldest.body.messages).toHaveLength(1);
      expect(oldest.body.nextCursor).toBeNull();

      const unpaged = await request(app)
        .get(`/messages/${id}/${seller.id}`)
        .set(...bearer(buyer));
      expectContract(messagesResponseSchema, unpaged);
      expect("nextCursor" in unpaged.body).toBe(false);

      expectError(
        await request(app)
          .get(`/messages/${id}/${seller.id}`)
          .query({ limit: 2, before: "garbage" })
          .set(...bearer(buyer)),
        400,
      );
    });
  });
});
