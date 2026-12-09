import { pool } from "./pool.js";
import { encodeCursor, type CursorKey } from "../http/cursor.js";

export interface ListingImageRow {
  url: string;
  position: number;
}

export interface ListingSummaryRow {
  id: string;
  title: string;
  price: number | null;
  city: string | null;
  created_at: Date;
  images: ListingImageRow[];
}

export interface ListingDetailRow {
  id: string;
  title: string;
  description: string | null;
  price: number | null;
  city: string | null;
  created_at: Date;
  categoryId: number | null;
  category: { name: string } | null;
  seller: { id: string; name: string | null; avatarUrl: string | null } | null;
  images: (ListingImageRow & { id: string })[];
}

export interface ListingFilters {
  status?: string;
  userId?: string;
  ids?: string[];
  q?: string;
  categoryId?: number;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: ListingSort;
  limit?: number;
  offset?: number;
  cursorMode?: boolean;
  cursor?: CursorKey;
  excludeSellersBlockedBy?: string;
}

export type ListingSort = "newest" | "oldest" | "price_asc" | "price_desc";

export interface ListingsPage {
  rows: ListingSummaryRow[];
  total: number | null;
  nextCursor?: string | null;
}

const ORDER_CLAUSES: Record<ListingSort, string> = {
  newest: "ORDER BY l.created_at DESC, l.id DESC",
  oldest: "ORDER BY l.created_at ASC, l.id ASC",
  price_asc: "ORDER BY l.price ASC NULLS LAST, l.id ASC",
  price_desc: "ORDER BY l.price DESC NULLS LAST, l.id DESC",
};

export function cursorValueKind(sort: ListingSort): "timestamp" | "number" {
  return sort === "newest" || sort === "oldest" ? "timestamp" : "number";
}

function keysetCondition(
  sort: ListingSort,
  cursor: CursorKey,
  addParam: (value: unknown) => string,
): string {
  const id = `${addParam(cursor.id)}::uuid`;
  if (sort === "newest" || sort === "oldest") {
    const ts = `${addParam(cursor.value)}::timestamptz`;
    const op = sort === "newest" ? "<" : ">";
    return `(l.created_at, l.id) ${op} (${ts}, ${id})`;
  }
  const op = sort === "price_asc" ? ">" : "<";
  if (cursor.value === null) {
    return `(l.price IS NULL AND l.id ${op} ${id})`;
  }
  const price = `${addParam(cursor.value)}::numeric`;
  return `(l.price IS NULL OR l.price ${op} ${price} OR (l.price = ${price} AND l.id ${op} ${id}))`;
}

interface CursorColumns {
  cursorTs: string;
  cursorPrice: string | null;
}

export async function listListings(
  filters: ListingFilters,
): Promise<ListingsPage> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  const sort: ListingSort = filters.sort ?? "newest";
  const cursorMode = filters.cursorMode === true;

  function addParam(value: unknown): string {
    params.push(value);
    return `$${params.length}`;
  }

  if (filters.userId) {
    conditions.push(`l.user_id = ${addParam(filters.userId)}`);
  } else if (!filters.ids) {
    conditions.push(`l.status = ${addParam(filters.status ?? "active")}`);
  }

  if (filters.ids) {
    if (filters.ids.length === 0) {
      return cursorMode
        ? { rows: [], total: 0, nextCursor: null }
        : { rows: [], total: 0 };
    }
    conditions.push(`l.id = ANY(${addParam(filters.ids)})`);
  }

  if (filters.q) {
    const p = addParam(`%${filters.q}%`);
    conditions.push(`(l.title ILIKE ${p} OR l.description ILIKE ${p})`);
  }
  if (filters.categoryId !== undefined) {
    conditions.push(`l.category_id = ${addParam(filters.categoryId)}`);
  }
  if (filters.city) {
    conditions.push(`l.city = ${addParam(filters.city)}`);
  }
  if (filters.minPrice !== undefined) {
    conditions.push(`l.price >= ${addParam(filters.minPrice)}`);
  }
  if (filters.maxPrice !== undefined) {
    conditions.push(`l.price <= ${addParam(filters.maxPrice)}`);
  }

  if (filters.excludeSellersBlockedBy) {
    conditions.push(
      `NOT EXISTS (SELECT 1 FROM user_blocks ub WHERE ub.blocker_id = ${addParam(filters.excludeSellersBlockedBy)} AND ub.blocked_id = l.user_id)`,
    );
  }

  const filterWhere = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";
  const filterParams = [...params];

  if (cursorMode && filters.cursor) {
    conditions.push(keysetCondition(sort, filters.cursor, addParam));
  }
  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const limit = filters.limit ?? 1000;
  const offset = cursorMode ? 0 : (filters.offset ?? 0);
  const limitParam = addParam(cursorMode ? limit + 1 : limit);
  const offsetParam = addParam(offset);
  const cursorColumns = cursorMode
    ? `, to_json(l.created_at) #>> '{}' AS "cursorTs", l.price::text AS "cursorPrice"`
    : "";

  const rowsResult = await pool.query(
    `SELECT l.id, l.title, l.price, l.city, l.created_at,
            COALESCE(
              json_agg(
                json_build_object('url', li.url, 'position', li.position)
                ORDER BY li.position
              ) FILTER (WHERE li.id IS NOT NULL),
              '[]'
            ) AS images${cursorColumns}
     FROM listings l
     LEFT JOIN listing_images li ON li.listing_id = l.id
     ${whereClause}
     GROUP BY l.id
     ${ORDER_CLAUSES[sort]}
     LIMIT ${limitParam} OFFSET ${offsetParam}`,
    params,
  );

  let total: number | null = null;
  const firstPage = cursorMode ? !filters.cursor : offset === 0;
  if (firstPage) {
    const countResult = await pool.query<{ count: string }>(
      `SELECT COUNT(*) FROM listings l ${filterWhere}`,
      filterParams,
    );
    total = Number(countResult.rows[0].count);
  }

  if (!cursorMode) {
    return { rows: rowsResult.rows as ListingSummaryRow[], total };
  }

  const fetched = rowsResult.rows as (ListingSummaryRow & CursorColumns)[];
  const hasMore = fetched.length > limit;
  const pageRows = hasMore ? fetched.slice(0, limit) : fetched;
  const last = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeCursor(sort, {
          value:
            cursorValueKind(sort) === "timestamp"
              ? last.cursorTs
              : last.cursorPrice,
          id: last.id,
        })
      : null;
  const rows = pageRows.map(
    ({ cursorTs: _ts, cursorPrice: _price, ...row }) => row,
  );

  return { rows, total, nextCursor };
}

export async function getListingById(
  id: string,
): Promise<ListingDetailRow | null> {
  const result = await pool.query(
    `SELECT l.id, l.title, l.description, l.price, l.city, l.created_at,
            l.category_id AS "categoryId",
            CASE WHEN c.id IS NOT NULL
              THEN json_build_object('name', c.name)
            END AS category,
            CASE WHEN u.id IS NOT NULL
              THEN json_build_object('id', u.id, 'name', u.name, 'avatarUrl', u.avatar_url)
            END AS seller,
            COALESCE(
              json_agg(
                json_build_object('id', li.id, 'url', li.url, 'position', li.position)
                ORDER BY li.position
              ) FILTER (WHERE li.id IS NOT NULL),
              '[]'
            ) AS images
     FROM listings l
     LEFT JOIN categories c ON c.id = l.category_id
     LEFT JOIN users u ON u.id = l.user_id
     LEFT JOIN listing_images li ON li.listing_id = l.id
     WHERE l.id = $1
     GROUP BY l.id, c.id, u.id`,
    [id],
  );
  return (result.rows[0] as ListingDetailRow) ?? null;
}

export interface CreateListingInput {
  userId: string;
  title: string;
  description: string;
  price: number;
  city: string;
  categoryId: number;
}

export async function createListing(
  input: CreateListingInput,
): Promise<{ id: string }> {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO listings (user_id, title, description, price, city, category_id, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'active')
     RETURNING id`,
    [
      input.userId,
      input.title,
      input.description,
      input.price,
      input.city,
      input.categoryId,
    ],
  );
  return result.rows[0];
}

export interface UpdateListingInput {
  title: string;
  description: string;
  price: number;
  city: string;
  categoryId: number;
  status?: string;
}

export async function updateListing(
  id: string,
  input: UpdateListingInput,
): Promise<void> {
  await pool.query(
    `UPDATE listings
     SET title = $1, description = $2, price = $3, city = $4, category_id = $5,
         status = COALESCE($6, status)
     WHERE id = $7`,
    [
      input.title,
      input.description,
      input.price,
      input.city,
      input.categoryId,
      input.status ?? null,
      id,
    ],
  );
}

export async function deleteListing(id: string): Promise<void> {
  await pool.query("DELETE FROM listings WHERE id = $1", [id]);
}

export async function getListingOwnerId(id: string): Promise<string | null> {
  const result = await pool.query<{ user_id: string }>(
    "SELECT user_id FROM listings WHERE id = $1",
    [id],
  );
  return result.rows[0]?.user_id ?? null;
}

export async function replaceListingImages(
  listingId: string,
  images: ListingImageRow[],
): Promise<void> {
  await pool.query("DELETE FROM listing_images WHERE listing_id = $1", [
    listingId,
  ]);
  if (images.length === 0) return;

  const values: string[] = [];
  const params: unknown[] = [];
  images.forEach((img, i) => {
    const base = i * 3;
    values.push(`($${base + 1}, $${base + 2}, $${base + 3})`);
    params.push(listingId, img.url, img.position);
  });

  await pool.query(
    `INSERT INTO listing_images (listing_id, url, position) VALUES ${values.join(", ")}`,
    params,
  );
}

export async function listActiveCities(): Promise<string[]> {
  const result = await pool.query<{ city: string }>(
    "SELECT DISTINCT city FROM listings WHERE status = 'active' AND city IS NOT NULL ORDER BY city",
  );
  return result.rows.map((r) => r.city);
}
