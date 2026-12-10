import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ApiClient,
  createUploadFormData,
  DEFAULT_UPLOAD_FILE_NAME,
  isBlobFile,
} from "../src/index.ts";
import {
  conversation,
  empty,
  IDS,
  json,
  listingDetail,
  listingSummary,
  me,
  message,
  setupClient,
  signIn,
  tokenPair,
} from "./helpers.ts";

const publicUser = {
  id: IDS.other,
  name: "Ivan",
  city: null,
  avatarUrl: null,
  role: "user",
};

const listingBody = {
  title: "Road bike",
  description: "Lightly used road bike, 56 cm frame.",
  price: 450,
  city: "Plovdiv",
  categoryId: 3,
  images: [{ url: "https://pub-dummy.r2.dev/b.jpg", position: 0 }],
};

interface EndpointCase {
  name: string;
  call: (api: ApiClient) => Promise<unknown>;
  method: string;
  path: string;
  query?: string;
  body?: unknown;
  auth: boolean;
  response: Response;
}

const cases: EndpointCase[] = [
  {
    name: "auth.register",
    call: (api) =>
      api.auth.register({
        email: "new@example.com",
        password: "password1",
        name: "New",
      }),
    method: "POST",
    path: "/auth/register",
    body: { email: "new@example.com", password: "password1", name: "New" },
    auth: false,
    response: json(201, { user: { ...me, emailVerified: false } }),
  },
  {
    name: "auth.resendVerification",
    call: (api) => api.auth.resendVerification({ email: "a@b.cd" }),
    method: "POST",
    path: "/auth/verify-email/resend",
    body: { email: "a@b.cd" },
    auth: false,
    response: empty(),
  },
  {
    name: "auth.confirmPasswordReset",
    call: (api) =>
      api.auth.confirmPasswordReset({ token: "t", password: "password1" }),
    method: "POST",
    path: "/auth/password-reset/confirm",
    body: { token: "t", password: "password1" },
    auth: false,
    response: empty(),
  },
  {
    name: "listings.cities",
    call: (api) => api.listings.cities(),
    method: "GET",
    path: "/listings/cities",
    auth: false,
    response: json(200, { cities: ["Plovdiv", "Sofia"] }),
  },
  {
    name: "listings.get",
    call: (api) => api.listings.get(IDS.listing),
    method: "GET",
    path: `/listings/${IDS.listing}`,
    auth: false,
    response: json(200, { listing: listingDetail() }),
  },
  {
    name: "listings.list defaults",
    call: (api) => api.listings.list(),
    method: "GET",
    path: "/listings",
    query: "",
    auth: false,
    response: json(200, { listings: [listingSummary(IDS.listing)], total: 1 }),
  },
  {
    name: "listings.create",
    call: (api) => api.listings.create(listingBody),
    method: "POST",
    path: "/listings",
    body: listingBody,
    auth: true,
    response: json(201, { id: IDS.listing }),
  },
  {
    name: "listings.update",
    call: (api) => api.listings.update(IDS.listing, listingBody),
    method: "PUT",
    path: `/listings/${IDS.listing}`,
    body: listingBody,
    auth: true,
    response: empty(),
  },
  {
    name: "listings.delete",
    call: (api) => api.listings.delete(IDS.listing),
    method: "DELETE",
    path: `/listings/${IDS.listing}`,
    auth: true,
    response: empty(),
  },
  {
    name: "listings.report",
    call: (api) => api.listings.report(IDS.listing, { reason: "scam" }),
    method: "POST",
    path: `/listings/${IDS.listing}/reports`,
    body: { reason: "scam" },
    auth: true,
    response: empty(201),
  },
  {
    name: "categories.list",
    call: (api) => api.categories.list(),
    method: "GET",
    path: "/categories",
    auth: false,
    response: json(200, {
      categories: [{ id: 3, name: "Sports", slug: "sports" }],
    }),
  },
  {
    name: "users.get",
    call: (api) => api.users.get(IDS.other),
    method: "GET",
    path: `/users/${IDS.other}`,
    auth: false,
    response: json(200, { user: publicUser }),
  },
  {
    name: "users.updateMe",
    call: (api) => api.users.updateMe({ name: "Maria", city: null }),
    method: "PATCH",
    path: "/users/me",
    body: { name: "Maria", city: null },
    auth: true,
    response: json(200, { user: { ...publicUser, id: IDS.me } }),
  },
  {
    name: "users.report",
    call: (api) => api.users.report(IDS.other, { reason: "harassment" }),
    method: "POST",
    path: `/users/${IDS.other}/reports`,
    body: { reason: "harassment" },
    auth: true,
    response: empty(201),
  },
  {
    name: "uploads.delete",
    call: (api) => api.uploads.delete(["https://pub-dummy.r2.dev/a.jpg"]),
    method: "DELETE",
    path: "/uploads",
    body: { urls: ["https://pub-dummy.r2.dev/a.jpg"] },
    auth: true,
    response: empty(),
  },
  {
    name: "favorites.list",
    call: (api) => api.favorites.list(),
    method: "GET",
    path: "/favorites",
    auth: true,
    response: json(200, { listingIds: [IDS.listing] }),
  },
  {
    name: "favorites.add",
    call: (api) => api.favorites.add(IDS.listing),
    method: "POST",
    path: `/favorites/${IDS.listing}`,
    auth: true,
    response: empty(),
  },
  {
    name: "favorites.remove",
    call: (api) => api.favorites.remove(IDS.listing),
    method: "DELETE",
    path: `/favorites/${IDS.listing}`,
    auth: true,
    response: empty(),
  },
  {
    name: "messages.conversations",
    call: (api) => api.messages.conversations(),
    method: "GET",
    path: "/messages/conversations",
    auth: true,
    response: json(200, { conversations: [conversation()] }),
  },
  {
    name: "messages.unread",
    call: (api) => api.messages.unread(),
    method: "GET",
    path: "/messages/unread",
    auth: true,
    response: json(200, {
      unread: [{ listing_id: IDS.listing, sender_id: IDS.other }],
    }),
  },
  {
    name: "messages.thread",
    call: (api) => api.messages.thread(IDS.listing, IDS.other),
    method: "GET",
    path: `/messages/${IDS.listing}/${IDS.other}`,
    auth: true,
    response: json(200, { messages: [message()] }),
  },
  {
    name: "messages.thread paged",
    call: (api) =>
      api.messages.thread(IDS.listing, IDS.other, undefined, {
        limit: 30,
        before: "c1",
      }),
    method: "GET",
    path: `/messages/${IDS.listing}/${IDS.other}`,
    query: "?limit=30&before=c1",
    auth: true,
    response: json(200, { messages: [message()], nextCursor: null }),
  },
  {
    name: "messages.send",
    call: (api) => api.messages.send(IDS.listing, IDS.other, "Hello"),
    method: "POST",
    path: `/messages/${IDS.listing}/${IDS.other}`,
    body: { body: "Hello" },
    auth: true,
    response: json(201, { message: message({ sender_id: IDS.me }) }),
  },
  {
    name: "messages.markRead",
    call: (api) => api.messages.markRead(IDS.listing, IDS.other),
    method: "PATCH",
    path: `/messages/${IDS.listing}/${IDS.other}/read`,
    auth: true,
    response: empty(),
  },
  {
    name: "messages.deleteThread",
    call: (api) => api.messages.deleteThread(IDS.listing, IDS.other),
    method: "DELETE",
    path: `/messages/${IDS.listing}/${IDS.other}`,
    auth: true,
    response: empty(),
  },
  {
    name: "admin.users",
    call: (api) => api.admin.users({ filter: "banned", limit: 20, offset: 40 }),
    method: "GET",
    path: "/admin/users",
    query: "?filter=banned&limit=20&offset=40",
    auth: true,
    response: json(200, {
      users: [
        {
          id: IDS.other,
          email: "ivan@example.com",
          role: "banned",
          reported: true,
        },
      ],
    }),
  },
  {
    name: "admin.searchUsers",
    call: (api) => api.admin.searchUsers({ q: "iv", filter: "all" }),
    method: "GET",
    path: "/admin/users/search",
    query: "?q=iv&filter=all",
    auth: true,
    response: json(200, { users: [] }),
  },
  {
    name: "admin.setUserRole",
    call: (api) => api.admin.setUserRole(IDS.other, "banned"),
    method: "PATCH",
    path: `/users/${IDS.other}/role`,
    body: { role: "banned" },
    auth: true,
    response: json(200, { user: { ...publicUser, role: "banned" } }),
  },
  {
    name: "admin.listingReports",
    call: (api) => api.admin.listingReports(),
    method: "GET",
    path: "/admin/reports",
    auth: true,
    response: json(200, {
      reports: [
        {
          listingId: IDS.listing,
          listingTitle: "Road bike",
          count: 2,
          unseenCount: 1,
          reasons: ["scam", "other"],
          lastReportedAt: "2026-12-03T12:00:00.000Z",
        },
      ],
    }),
  },
  {
    name: "admin.listingReport",
    call: (api) => api.admin.listingReport(IDS.listing),
    method: "GET",
    path: `/admin/reports/${IDS.listing}`,
    auth: true,
    response: json(200, { listing: null, reports: [] }),
  },
  {
    name: "admin.markListingReportsSeen",
    call: (api) => api.admin.markListingReportsSeen(IDS.listing),
    method: "PATCH",
    path: `/admin/reports/${IDS.listing}/seen`,
    auth: true,
    response: empty(),
  },
  {
    name: "admin.dismissListingReports",
    call: (api) => api.admin.dismissListingReports(IDS.listing),
    method: "DELETE",
    path: `/admin/reports/${IDS.listing}`,
    auth: true,
    response: empty(),
  },
  {
    name: "admin.userReports",
    call: (api) => api.admin.userReports(),
    method: "GET",
    path: "/admin/user-reports",
    auth: true,
    response: json(200, { reports: [] }),
  },
  {
    name: "admin.userReport",
    call: (api) => api.admin.userReport(IDS.other),
    method: "GET",
    path: `/admin/user-reports/${IDS.other}`,
    auth: true,
    response: json(200, {
      user: { id: IDS.other, name: null },
      reports: [
        {
          id: IDS.message,
          created_at: "2026-12-03T12:00:00.000Z",
          reporter_id: IDS.me,
          reporter_email: "maria@example.com",
          reporter_name: "Maria",
          reason: "harassment",
        },
      ],
    }),
  },
  {
    name: "admin.markUserReportsSeen",
    call: (api) => api.admin.markUserReportsSeen(IDS.other),
    method: "PATCH",
    path: `/admin/user-reports/${IDS.other}/seen`,
    auth: true,
    response: empty(),
  },
  {
    name: "admin.dismissUserReports",
    call: (api) => api.admin.dismissUserReports(IDS.other),
    method: "DELETE",
    path: `/admin/user-reports/${IDS.other}`,
    auth: true,
    response: empty(),
  },
  {
    name: "blocks.list",
    call: (api) => api.blocks.list(),
    method: "GET",
    path: "/users/me/blocks",
    auth: true,
    response: json(200, {
      users: [
        {
          id: IDS.other,
          name: "Ivan",
          avatarUrl: null,
          blockedAt: "2026-12-03T12:00:00.000Z",
        },
      ],
    }),
  },
  {
    name: "blocks.block",
    call: (api) => api.blocks.block(IDS.other),
    method: "POST",
    path: `/users/${IDS.other}/block`,
    auth: true,
    response: empty(),
  },
  {
    name: "blocks.unblock",
    call: (api) => api.blocks.unblock(IDS.other),
    method: "DELETE",
    path: `/users/${IDS.other}/block`,
    auth: true,
    response: empty(),
  },
  {
    name: "messageReports.create",
    call: (api) =>
      api.messageReports.create(IDS.message, { reason: "harassment" }),
    method: "POST",
    path: `/messages/${IDS.message}/reports`,
    body: { reason: "harassment" },
    auth: true,
    response: empty(201),
  },
  {
    name: "admin.messageReports",
    call: (api) => api.admin.messageReports(),
    method: "GET",
    path: "/admin/message-reports",
    auth: true,
    response: json(200, {
      reports: [
        {
          reportId: IDS.message2,
          messageId: IDS.message,
          listingId: IDS.listing,
          listingTitle: "Road bike",
          senderId: IDS.other,
          senderName: "Ivan",
          bodySnapshot: "Hello",
          count: 1,
          unseenCount: 1,
          reasons: ["harassment"],
          lastReportedAt: "2026-12-03T12:00:00.000Z",
        },
      ],
    }),
  },
  {
    name: "admin.messageReport",
    call: (api) => api.admin.messageReport(IDS.message2),
    method: "GET",
    path: `/admin/message-reports/${IDS.message2}`,
    auth: true,
    response: json(200, {
      message: {
        id: IDS.message,
        body: "Hello",
        sentAt: "2026-12-03T11:00:00.000Z",
      },
      sender: { id: IDS.other, name: "Ivan", email: "ivan@example.com" },
      listing: { id: IDS.listing, title: "Road bike" },
      reports: [
        {
          id: IDS.message2,
          reason: "harassment",
          created_at: "2026-12-03T12:00:00.000Z",
          reporter_id: IDS.me,
          reporter_email: "maria@example.com",
          reporter_name: "Maria",
        },
      ],
    }),
  },
  {
    name: "admin.markMessageReportsSeen",
    call: (api) => api.admin.markMessageReportsSeen(IDS.message2),
    method: "PATCH",
    path: `/admin/message-reports/${IDS.message2}/seen`,
    auth: true,
    response: empty(),
  },
  {
    name: "admin.dismissMessageReports",
    call: (api) => api.admin.dismissMessageReports(IDS.message2),
    method: "DELETE",
    path: `/admin/message-reports/${IDS.message2}`,
    auth: true,
    response: empty(),
  },
  {
    name: "system.verifyTurnstile",
    call: (api) => api.system.verifyTurnstile("turnstile-token"),
    method: "POST",
    path: "/turnstile/verify",
    body: { token: "turnstile-token" },
    auth: false,
    response: json(200, { success: true }),
  },
];

describe("endpoint map", () => {
  it.each(cases)("$name calls $method $path", async (endpoint) => {
    const setup = setupClient();
    const pair = await signIn(setup);
    setup.fake.on(endpoint.method, endpoint.path, endpoint.response);

    await endpoint.call(setup.api);

    const [call] = setup.fake.callsTo(endpoint.method, endpoint.path);
    expect(call).toBeDefined();
    if (endpoint.query !== undefined)
      expect(call?.url.search).toBe(endpoint.query);
    if (endpoint.body !== undefined) expect(call?.body).toEqual(endpoint.body);
    expect(call?.headers.authorization).toBe(
      endpoint.auth ? `Bearer ${pair.accessToken}` : undefined,
    );
  });

  it("covers every route of the existing and planned API", () => {
    const covered = new Set([
      ...cases.map((endpoint) => `${endpoint.method} ${endpoint.path}`),
      "POST /auth/login",
      "POST /auth/google",
      "POST /auth/verify-email/confirm",
      "POST /auth/refresh",
      "POST /auth/logout",
      "GET /auth/me",
      "POST /auth/password-reset/request",
      "GET /listings",
      "POST /uploads",
      "DELETE /users/me",
      "GET /health",
    ]);
    expect(covered.size).toBe(54);
  });
});

describe("uploads", () => {
  let originalFormData: typeof FormData;

  beforeEach(() => {
    originalFormData = globalThis.FormData;
  });

  afterEach(() => {
    globalThis.FormData = originalFormData;
  });

  it("sends a web Blob/File in the multipart field `file` without a manual Content-Type", async () => {
    const setup = setupClient();
    await signIn(setup);
    setup.fake.on(
      "POST",
      "/uploads",
      json(201, { url: "https://pub-dummy.r2.dev/u/x.jpg" }),
    );
    const file = new File([new Uint8Array([255, 216, 255])], "bike.jpg", {
      type: "image/jpeg",
    });

    await expect(setup.api.uploads.upload(file)).resolves.toEqual({
      url: "https://pub-dummy.r2.dev/u/x.jpg",
    });

    const [call] = setup.fake.callsTo("POST", "/uploads");
    expect(call?.headers["content-type"]).toBeUndefined();
    expect(call?.headers.authorization).toMatch(/^Bearer /);
    expect(call?.body).toBeInstanceOf(FormData);
    const form = call?.body as FormData;
    const sent = form.get("file");
    expect(sent).toBeInstanceOf(File);
    expect((sent as File).name).toBe("bike.jpg");
    expect((sent as File).type).toBe("image/jpeg");
    expect((sent as File).size).toBe(3);
  });

  it("names blobs that have no file name", () => {
    const blob = new Blob(["x"], { type: "image/jpeg" });
    expect(isBlobFile(blob)).toBe(true);
    const named = createUploadFormData(blob).get("file") as File;
    expect(named.name).toBe(DEFAULT_UPLOAD_FILE_NAME);
    const custom = createUploadFormData(blob, "avatar.jpg").get("file") as File;
    expect(custom.name).toBe("avatar.jpg");
  });

  it("appends a React Native { uri, name, type } object as the `file` part", async () => {
    const appended: { name: string; value: unknown; fileName?: string }[] = [];
    class RecordingFormData {
      append(name: string, value: unknown, fileName?: string) {
        appended.push({ name, value, fileName });
      }
    }
    globalThis.FormData = RecordingFormData as unknown as typeof FormData;
    const setup = setupClient();
    await signIn(setup);
    setup.fake.on(
      "POST",
      "/uploads",
      json(201, { url: "https://pub-dummy.r2.dev/u/y.jpg" }),
    );
    const nativeFile = {
      uri: "file:///var/mobile/Containers/Data/tmp/photo.jpg",
      name: "photo.jpg",
      type: "image/jpeg",
    };

    await setup.api.uploads.upload(nativeFile, { fileName: "listing-1.jpg" });

    expect(isBlobFile(nativeFile)).toBe(false);
    expect(appended).toEqual([
      {
        name: "file",
        value: { ...nativeFile, name: "listing-1.jpg" },
        fileName: undefined,
      },
    ]);
    const [call] = setup.fake.callsTo("POST", "/uploads");
    expect(call?.body).toBeInstanceOf(RecordingFormData);
    expect(call?.headers["content-type"]).toBeUndefined();
  });

  it("retries an upload once after a refresh, rebuilding nothing", async () => {
    const setup = setupClient();
    await signIn(setup);
    setup.fake.once("POST", "/uploads", json(401, { error: "expired" }));
    setup.fake.on(
      "POST",
      "/uploads",
      json(201, { url: "https://pub-dummy.r2.dev/u/z.jpg" }),
    );
    setup.fake.on("POST", "/auth/refresh", json(200, tokenPair()));
    const spy = vi.spyOn(globalThis, "FormData");

    await setup.api.uploads.upload(new Blob(["x"], { type: "image/jpeg" }));

    expect(setup.fake.callsTo("POST", "/uploads")).toHaveLength(2);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
