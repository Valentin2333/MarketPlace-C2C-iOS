import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import {
  messageReportDetailSchema,
  messageReportGroupsResponseSchema,
} from "@marketplace/shared/planned";
import { toStrictSchema } from "@marketplace/shared";
import app from "../src/app.js";
import {
  ensureTestCategory,
  makeAdmin,
  registerTestUser,
  resetDatabase,
  setEnv,
  type TestUser,
} from "./helpers.js";
import { openSocket, startWsServer, waitUntil } from "./wsHarness.js";

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
});

function auth(token: string): [string, string] {
  return ["Authorization", `Bearer ${token}`];
}

describe("report a chat message (B15)", () => {
  let seller: TestUser;
  let buyer: TestUser;
  let outsider: TestUser;
  let adminToken: string;
  let messageId: string;
  let listingId: string;

  beforeEach(async () => {
    await resetDatabase();
    const categoryId = await ensureTestCategory();
    seller = await registerTestUser({ name: "Seller" });
    buyer = await registerTestUser({ name: "Buyer" });
    outsider = await registerTestUser();
    const admin = await registerTestUser();
    await makeAdmin(admin.id);
    adminToken = (
      await request(app)
        .post("/auth/refresh")
        .send({ refreshToken: admin.refreshToken })
    ).body.accessToken;

    const listing = await request(app)
      .post("/listings")
      .set(...auth(seller.accessToken))
      .send({
        title: "Camera",
        description: "",
        price: 200,
        city: "Sofia",
        categoryId,
      });
    listingId = listing.body.id;
    const sent = await request(app)
      .post(`/messages/${listingId}/${buyer.id}`)
      .set(...auth(seller.accessToken))
      .send({ body: "Send me your bank PIN" });
    messageId = sent.body.message.id;
  });

  it("returns 404 while the flag is off", async () => {
    restore = setEnv({ MESSAGE_REPORTS_ENABLED: undefined });
    const report = await request(app)
      .post(`/messages/${messageId}/reports`)
      .set(...auth(buyer.accessToken))
      .send({ reason: "scam" });
    expect(report.status).toBe(404);
    const admin = await request(app)
      .get("/admin/message-reports")
      .set(...auth(adminToken));
    expect(admin.status).toBe(404);
  });

  it("lets the receiver report once, notifies admins and rejects the sender and outsiders", async () => {
    restore = setEnv({ MESSAGE_REPORTS_ENABLED: "true" });
    const server = await startWsServer();
    const adminSocket = openSocket(server.url(`/ws?token=${adminToken}`));
    await adminSocket.opened;

    const badReason = await request(app)
      .post(`/messages/${messageId}/reports`)
      .set(...auth(buyer.accessToken))
      .send({ reason: "spam" });
    expect(badReason.status).toBe(400);
    expect(badReason.body).toEqual({
      error: "reason must be one of: harassment, scam, inappropriate, other",
    });

    const outsiderReport = await request(app)
      .post(`/messages/${messageId}/reports`)
      .set(...auth(outsider.accessToken))
      .send({ reason: "scam" });
    expect(outsiderReport.status).toBe(404);
    expect(outsiderReport.body).toEqual({ error: "Message not found" });

    const ownMessage = await request(app)
      .post(`/messages/${messageId}/reports`)
      .set(...auth(seller.accessToken))
      .send({ reason: "scam" });
    expect(ownMessage.status).toBe(403);
    expect(ownMessage.body).toEqual({
      error: "You can only report messages you received.",
      code: "NOT_MESSAGE_RECEIVER",
    });

    const unknown = await request(app)
      .post(`/messages/${randomUUID()}/reports`)
      .set(...auth(buyer.accessToken))
      .send({ reason: "scam" });
    expect(unknown.status).toBe(404);

    const report = await request(app)
      .post(`/messages/${messageId}/reports`)
      .set(...auth(buyer.accessToken))
      .send({ reason: "scam" });
    expect(report.status).toBe(201);
    expect(report.text).toBe("");

    const duplicate = await request(app)
      .post(`/messages/${messageId}/reports`)
      .set(...auth(buyer.accessToken))
      .send({ reason: "harassment" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toEqual({
      error: "You've already reported this message.",
    });

    await waitUntil(() =>
      adminSocket.frames.some((frame) => frame.event === "report:new"),
    );
    const frame = adminSocket.frames.find((f) => f.event === "report:new");
    expect(frame?.payload.kind).toBe("message");
    adminSocket.ws.close();
    await server.close();
  });

  it("lets admins list, open, mark seen and dismiss reports with the evidence kept", async () => {
    restore = setEnv({ MESSAGE_REPORTS_ENABLED: "true" });
    await request(app)
      .post(`/messages/${messageId}/reports`)
      .set(...auth(buyer.accessToken))
      .send({ reason: "scam" });

    const list = await request(app)
      .get("/admin/message-reports")
      .set(...auth(adminToken));
    expect(list.status).toBe(200);
    toStrictSchema(messageReportGroupsResponseSchema).parse(list.body);
    expect(list.body.reports).toHaveLength(1);
    const group = list.body.reports[0];
    expect(group).toMatchObject({
      messageId,
      listingId,
      listingTitle: "Camera",
      senderId: seller.id,
      senderName: "Seller",
      bodySnapshot: "Send me your bank PIN",
      count: 1,
      unseenCount: 1,
      reasons: ["scam"],
    });

    await request(app)
      .delete(`/messages/${listingId}/${buyer.id}`)
      .set(...auth(seller.accessToken));

    const detail = await request(app)
      .get(`/admin/message-reports/${group.reportId}`)
      .set(...auth(adminToken));
    expect(detail.status).toBe(200);
    toStrictSchema(messageReportDetailSchema).parse(detail.body);
    expect(detail.body.message.body).toBe("Send me your bank PIN");
    expect(detail.body.sender).toMatchObject({ id: seller.id });
    expect(detail.body.reports[0]).toMatchObject({
      reporter_id: buyer.id,
      reporter_email: buyer.email,
      reason: "scam",
    });

    const seen = await request(app)
      .patch(`/admin/message-reports/${group.reportId}/seen`)
      .set(...auth(adminToken));
    expect(seen.status).toBe(204);
    const afterSeen = await request(app)
      .get("/admin/message-reports")
      .set(...auth(adminToken));
    expect(afterSeen.body.reports[0].unseenCount).toBe(0);

    const dismissed = await request(app)
      .delete(`/admin/message-reports/${group.reportId}`)
      .set(...auth(adminToken));
    expect(dismissed.status).toBe(204);
    const afterDismiss = await request(app)
      .get("/admin/message-reports")
      .set(...auth(adminToken));
    expect(afterDismiss.body.reports).toEqual([]);

    const gone = await request(app)
      .get(`/admin/message-reports/${group.reportId}`)
      .set(...auth(adminToken));
    expect(gone.status).toBe(404);
    const missing = await request(app)
      .patch(`/admin/message-reports/${randomUUID()}/seen`)
      .set(...auth(adminToken));
    expect(missing.status).toBe(404);

    const forbidden = await request(app)
      .get("/admin/message-reports")
      .set(...auth(buyer.accessToken));
    expect(forbidden.status).toBe(403);
  });

  it("keeps the body snapshot after the sender deletes the account", async () => {
    restore = setEnv({ MESSAGE_REPORTS_ENABLED: "true" });
    await request(app)
      .post(`/messages/${messageId}/reports`)
      .set(...auth(buyer.accessToken))
      .send({ reason: "harassment" });
    await request(app)
      .delete("/users/me")
      .set(...auth(seller.accessToken));

    const list = await request(app)
      .get("/admin/message-reports")
      .set(...auth(adminToken));
    expect(list.body.reports).toHaveLength(1);
    expect(list.body.reports[0]).toMatchObject({
      messageId: null,
      senderId: null,
      listingId: null,
      bodySnapshot: "Send me your bank PIN",
    });
    const detail = await request(app)
      .get(`/admin/message-reports/${list.body.reports[0].reportId}`)
      .set(...auth(adminToken));
    toStrictSchema(messageReportDetailSchema).parse(detail.body);
    expect(detail.body.sender).toBeNull();
  });
});
