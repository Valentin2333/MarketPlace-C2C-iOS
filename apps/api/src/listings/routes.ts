import { Router, type Request } from "express";
import {
  listListings,
  getListingById,
  createListing,
  updateListing,
  deleteListing,
  replaceListingImages,
  getListingOwnerId,
  listActiveCities,
  cursorValueKind,
} from "../db/listings.js";
import { createListingReport } from "../db/reports.js";
import { decodeCursor } from "../http/cursor.js";
import { userBlockingActive } from "../config/featureGates.js";
import { assertListingAllowed } from "../moderation/filter.js";
import { broadcastToAll, broadcastToAdmins } from "../ws/server.js";
import {
  optionalUserId,
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/requireAuth.js";
import { requireNotBanned } from "../middleware/requireNotBanned.js";
import {
  HttpError,
  isUuid,
  parseQueryInt,
  validateUuidParams,
} from "../http/errors.js";

const router = Router();

validateUuidParams(router, { id: "Listing not found" });

function paramId(req: Request): string {
  const { id } = req.params;
  return Array.isArray(id) ? id[0] : id;
}

const SORT_VALUES = ["newest", "oldest", "price_asc", "price_desc"] as const;
type SortValue = (typeof SORT_VALUES)[number];

function parseSort(value: unknown): SortValue | undefined {
  return typeof value === "string" &&
    (SORT_VALUES as readonly string[]).includes(value)
    ? (value as SortValue)
    : undefined;
}

function parseNumber(value: unknown): number | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isNaN(n) ? undefined : n;
}

router.get("/cities", async (_req, res) => {
  const cities = await listActiveCities();
  res.json({ cities });
});

function parseUserId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (!isUuid(value)) {
    throw new HttpError(400, "Invalid query parameter: userId");
  }
  return value;
}

function parseIds(value: unknown): string[] | undefined {
  if (typeof value !== "string") return undefined;
  const list = value.split(",").filter((id) => id.length > 0);
  if (!list.every(isUuid)) {
    throw new HttpError(400, "Invalid query parameter: ids");
  }
  return list;
}

router.get("/", async (req, res) => {
  const { q, category, city, min, max, sort, userId, ids, limit, offset } =
    req.query;
  const sortValue = parseSort(sort);
  const rawCursor =
    typeof req.query.cursor === "string" && req.query.cursor.length > 0
      ? req.query.cursor
      : undefined;
  const cursorMode =
    req.query.pagination === "cursor" || rawCursor !== undefined;
  const effectiveSort = sortValue ?? "newest";
  const cursor = rawCursor
    ? decodeCursor(rawCursor, effectiveSort, cursorValueKind(effectiveSort))
    : undefined;

  const viewerId = (await userBlockingActive()) ? optionalUserId(req) : null;

  const { rows, total, nextCursor } = await listListings({
    cursorMode,
    cursor,
    excludeSellersBlockedBy: viewerId ?? undefined,
    q: typeof q === "string" ? q : undefined,
    categoryId: parseQueryInt("category", category),
    city: typeof city === "string" ? city : undefined,
    minPrice: parseNumber(min),
    maxPrice: parseNumber(max),
    sort: sortValue,
    userId: parseUserId(userId),
    ids: parseIds(ids),
    limit: parseQueryInt("limit", limit),
    offset: parseQueryInt("offset", offset) ?? 0,
  });

  if (cursorMode) {
    res.json({ listings: rows, total, nextCursor: nextCursor ?? null });
    return;
  }
  res.json({ listings: rows, total });
});

router.get("/:id", async (req, res) => {
  const listing = await getListingById(paramId(req));
  if (!listing) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }
  res.json({ listing });
});

function validateListingBody(body: unknown): {
  title: string;
  description: string;
  price: number;
  city: string;
  categoryId: number;
} | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;

  if (typeof b.title !== "string" || b.title.trim().length === 0) return null;
  if (typeof b.description !== "string") return null;
  if (typeof b.price !== "number" || Number.isNaN(b.price)) return null;
  if (typeof b.city !== "string" || b.city.trim().length === 0) return null;
  if (typeof b.categoryId !== "number") return null;

  return {
    title: b.title.trim(),
    description: b.description.trim(),
    price: b.price,
    city: b.city.trim(),
    categoryId: b.categoryId,
  };
}

function validateImages(
  body: unknown,
): { url: string; position: number }[] | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const images = (body as Record<string, unknown>).images;
  if (images === undefined) return undefined;
  if (!Array.isArray(images)) return undefined;

  return images
    .filter(
      (img): img is { url: string; position: number } =>
        typeof img === "object" &&
        img !== null &&
        typeof (img as Record<string, unknown>).url === "string" &&
        typeof (img as Record<string, unknown>).position === "number",
    )
    .map((img) => ({ url: img.url, position: img.position }));
}

router.post(
  "/",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const fields = validateListingBody(req.body);
    if (!fields) {
      res.status(400).json({ error: "Invalid listing data" });
      return;
    }
    await assertListingAllowed(fields);

    const { id } = await createListing({ userId: req.user!.id, ...fields });

    const images = validateImages(req.body);
    if (images && images.length > 0) {
      await replaceListingImages(id, images);
    }

    broadcastToAll("listing:new", { listingId: id });

    res.status(201).json({ id });
  },
);

router.put(
  "/:id",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const ownerId = await getListingOwnerId(paramId(req));
    if (!ownerId) {
      res.status(404).json({ error: "Listing not found" });
      return;
    }
    if (ownerId !== req.user!.id && req.user!.role !== "admin") {
      res
        .status(403)
        .json({ error: "You don't have permission to edit this listing" });
      return;
    }

    const fields = validateListingBody(req.body);
    if (!fields) {
      res.status(400).json({ error: "Invalid listing data" });
      return;
    }
    await assertListingAllowed(fields);

    const bodyStatus = (req.body as Record<string, unknown>)?.status;
    const status = typeof bodyStatus === "string" ? bodyStatus : undefined;

    await updateListing(paramId(req), { ...fields, status });

    const images = validateImages(req.body);
    if (images !== undefined) {
      await replaceListingImages(paramId(req), images);
    }

    res.status(204).send();
  },
);

router.delete(
  "/:id",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const ownerId = await getListingOwnerId(paramId(req));
    if (!ownerId) {
      res.status(404).json({ error: "Listing not found" });
      return;
    }
    if (ownerId !== req.user!.id && req.user!.role !== "admin") {
      res
        .status(403)
        .json({ error: "You don't have permission to delete this listing" });
      return;
    }

    await deleteListing(paramId(req));
    res.status(204).send();
  },
);

router.post(
  "/:id/reports",
  requireAuth,
  requireNotBanned,
  async (req: AuthenticatedRequest, res) => {
    const { reason } = req.body ?? {};
    if (typeof reason !== "string" || !reason.trim()) {
      res.status(400).json({ error: "A reason is required" });
      return;
    }

    const { duplicate } = await createListingReport(
      paramId(req),
      req.user!.id,
      reason,
    );
    if (duplicate) {
      res.status(409).json({ error: "You've already reported this listing." });
      return;
    }

    broadcastToAdmins("report:new", {
      kind: "listing",
      listingId: paramId(req),
    });

    res.status(201).send();
  },
);

export default router;
