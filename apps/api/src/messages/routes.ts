import { Router, type Request } from "express";
import {
  listConversations,
  getThreadMessages,
  getThreadPage,
  THREAD_CURSOR_SORT,
  sendMessage,
  markThreadRead,
  softDeleteChat,
  listUnread,
} from "../db/messages.js";
import { broadcastToAdmins, sendToUser } from "../ws/server.js";
import {
  createMessageReport,
  findReportableMessage,
  MESSAGE_REPORT_REASONS,
} from "../db/messageReports.js";
import {
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/requireAuth.js";
import { requireNotBanned } from "../middleware/requireNotBanned.js";
import {
  HttpError,
  parseQueryInt,
  validateUuidParams,
} from "../http/errors.js";
import { decodeCursor } from "../http/cursor.js";
import {
  messageReportsActive,
  userBlockingActive,
} from "../config/featureGates.js";
import { assertMessageAllowed } from "../moderation/filter.js";
import { isBlockedPair } from "../db/blocks.js";

const DEFAULT_THREAD_PAGE = 20;
const MAX_THREAD_PAGE = 100;

const router = Router();

validateUuidParams(router, {
  listingId: "Listing not found",
  otherId: "User not found",
  messageId: "Message not found",
});

function paramValue(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
}

router.get(
  "/conversations",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const conversations = await listConversations(
      req.user!.id,
      await userBlockingActive(),
    );
    res.json({ conversations });
  },
);

router.get("/unread", requireAuth, async (req: AuthenticatedRequest, res) => {
  const unread = await listUnread(req.user!.id, await userBlockingActive());
  res.json({ unread });
});

router.get(
  "/:listingId/:otherId",
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const listingId = paramValue(req, "listingId");
    const otherId = paramValue(req, "otherId");
    const limit = parseQueryInt("limit", req.query.limit);
    const before =
      typeof req.query.before === "string" && req.query.before.length > 0
        ? decodeCursor(req.query.before, THREAD_CURSOR_SORT, "timestamp")
        : undefined;
    const paged = limit !== undefined || before !== undefined;

    if (
      (await userBlockingActive()) &&
      (await isBlockedPair(req.user!.id, otherId))
    ) {
      res.json(paged ? { messages: [], nextCursor: null } : { messages: [] });
      return;
    }

    if (!paged) {
      const messages = await getThreadMessages(
        listingId,
        req.user!.id,
        otherId,
      );
      res.json({ messages });
      return;
    }

    if (limit === 0) {
      throw new HttpError(400, "Invalid query parameter: limit");
    }
    const page = await getThreadPage(
      listingId,
      req.user!.id,
      otherId,
      Math.min(limit ?? DEFAULT_THREAD_PAGE, MAX_THREAD_PAGE),
      before,
    );
    res.json(page);
  },
);

router.post(
  "/:messageId/reports",
  async (_req, res, next) => {
    if (!(await messageReportsActive())) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    next();
  },
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const { reason } = req.body ?? {};
    if (
      typeof reason !== "string" ||
      !(MESSAGE_REPORT_REASONS as readonly string[]).includes(reason)
    ) {
      res.status(400).json({
        error: `reason must be one of: ${MESSAGE_REPORT_REASONS.join(", ")}`,
      });
      return;
    }

    const message = await findReportableMessage(paramValue(req, "messageId"));
    const userId = req.user!.id;
    if (
      !message ||
      (message.sender_id !== userId && message.receiver_id !== userId)
    ) {
      res.status(404).json({ error: "Message not found" });
      return;
    }
    if (message.receiver_id !== userId) {
      throw new HttpError(403, "You can only report messages you received.", {
        code: "NOT_MESSAGE_RECEIVER",
      });
    }

    const created = await createMessageReport(message, userId, reason);
    if ("duplicate" in created) {
      res.status(409).json({ error: "You've already reported this message." });
      return;
    }

    broadcastToAdmins("report:new", { kind: "message", reportId: created.id });
    res.status(201).send();
  },
);

router.post(
  "/:listingId/:otherId",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const { body } = req.body ?? {};
    if (typeof body !== "string" || !body.trim()) {
      res.status(400).json({ error: "Message body is required" });
      return;
    }

    const listingId = paramValue(req, "listingId");
    const otherId = paramValue(req, "otherId");
    assertMessageAllowed(body);

    if (otherId === req.user!.id) {
      res.status(400).json({ error: "You can't message yourself" });
      return;
    }

    if (
      (await userBlockingActive()) &&
      (await isBlockedPair(req.user!.id, otherId))
    ) {
      throw new HttpError(403, "You can't message this user.", {
        code: "USER_BLOCKED",
      });
    }

    const message = await sendMessage(
      listingId,
      req.user!.id,
      otherId,
      body.trim(),
    );

    sendToUser(otherId, "message:new", { listingId, message });
    sendToUser(req.user!.id, "message:new", { listingId, message });

    res.status(201).json({ message });
  },
);

router.patch(
  "/:listingId/:otherId/read",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const listingId = paramValue(req, "listingId");
    const otherId = paramValue(req, "otherId");
    await markThreadRead(listingId, req.user!.id, otherId);

    const blocked =
      (await userBlockingActive()) &&
      (await isBlockedPair(req.user!.id, otherId));
    if (!blocked) {
      sendToUser(otherId, "message:read", {
        listingId,
        readerId: req.user!.id,
      });
    }

    res.status(204).send();
  },
);

router.delete(
  "/:listingId/:otherId",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const listingId = paramValue(req, "listingId");
    const otherId = paramValue(req, "otherId");
    await softDeleteChat(listingId, req.user!.id, otherId);
    res.status(204).send();
  },
);

export default router;
