import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { messageReportsActive } from "../config/featureGates.js";
import {
  dismissMessageReports,
  getMessageReportDetail,
  listGroupedMessageReports,
  markMessageReportsSeen,
} from "../db/messageReports.js";
import { listUsers, searchUsers } from "../db/adminUsers.js";
import {
  listGroupedListingReports,
  getListingReportDetail,
  markListingReportsSeen,
  dismissListingReports,
} from "../db/reports.js";
import {
  listGroupedUserReports,
  getUserReportDetail,
  markUserReportsSeen,
  dismissUserReports,
} from "../db/userReports.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { parseQueryInt, validateUuidParams } from "../http/errors.js";

const router = Router();

router.use(requireAuth, requireAdmin);

validateUuidParams(router, {
  listingId: "Listing not found",
  reportedId: "User not found",
  reportId: "Report not found",
});

async function requireMessageReports(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!(await messageReportsActive())) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  next();
}

router.get("/message-reports", requireMessageReports, async (_req, res) => {
  const reports = await listGroupedMessageReports();
  res.json({ reports });
});

router.get(
  "/message-reports/:reportId",
  requireMessageReports,
  async (req, res) => {
    const detail = await getMessageReportDetail(paramValue(req, "reportId"));
    if (!detail) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    res.json(detail);
  },
);

router.patch(
  "/message-reports/:reportId/seen",
  requireMessageReports,
  async (req, res) => {
    const found = await markMessageReportsSeen(paramValue(req, "reportId"));
    if (!found) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    res.status(204).send();
  },
);

router.delete(
  "/message-reports/:reportId",
  requireMessageReports,
  async (req, res) => {
    const found = await dismissMessageReports(paramValue(req, "reportId"));
    if (!found) {
      res.status(404).json({ error: "Report not found" });
      return;
    }
    res.status(204).send();
  },
);

function paramValue(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : value;
}

function parseFilter(value: unknown): "all" | "banned" {
  return value === "banned" ? "banned" : "all";
}

router.get("/users", async (req, res) => {
  const limit = parseQueryInt("limit", req.query.limit) || 10;
  const offset = parseQueryInt("offset", req.query.offset) || 0;
  const filter = parseFilter(req.query.filter);
  const users = await listUsers(filter, limit, offset);
  res.json({ users });
});

router.get("/users/search", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const filter = parseFilter(req.query.filter);
  if (q.length < 2) {
    res.json({ users: [] });
    return;
  }
  const users = await searchUsers(q, filter);
  res.json({ users });
});

router.get("/reports", async (_req, res) => {
  const reports = await listGroupedListingReports();
  res.json({ reports });
});

router.get("/reports/:listingId", async (req, res) => {
  const detail = await getListingReportDetail(paramValue(req, "listingId"));
  res.json(detail);
});

router.patch("/reports/:listingId/seen", async (req, res) => {
  await markListingReportsSeen(paramValue(req, "listingId"));
  res.status(204).send();
});

router.delete("/reports/:listingId", async (req, res) => {
  await dismissListingReports(paramValue(req, "listingId"));
  res.status(204).send();
});

router.get("/user-reports", async (_req, res) => {
  const reports = await listGroupedUserReports();
  res.json({ reports });
});

router.get("/user-reports/:reportedId", async (req, res) => {
  const detail = await getUserReportDetail(paramValue(req, "reportedId"));
  res.json(detail);
});

router.patch("/user-reports/:reportedId/seen", async (req, res) => {
  await markUserReportsSeen(paramValue(req, "reportedId"));
  res.status(204).send();
});

router.delete("/user-reports/:reportedId", async (req, res) => {
  await dismissUserReports(paramValue(req, "reportedId"));
  res.status(204).send();
});

export default router;
