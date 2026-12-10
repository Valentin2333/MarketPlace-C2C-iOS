import pg from "pg";
import {
  CATEGORIES,
  fixtures,
  imageUrl,
  listings,
  SEED_PASSWORD,
  type SeedUserKey,
  users,
} from "./data.ts";

const BASE_TIME = Date.parse("2026-12-01T09:00:00Z");
const HOUR = 60 * 60 * 1000;

function at(offsetHours: number): Date {
  return new Date(BASE_TIME + offsetHours * HOUR);
}

function userId(key: SeedUserKey): string {
  return users[key].id;
}

async function truncateAll(client: pg.ClientBase): Promise<void> {
  const { rows } = await client.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations'",
  );
  if (rows.length === 0) return;
  const tables = rows.map((row) => `"${row.tablename}"`).join(", ");
  await client.query(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}

async function seedUsers(client: pg.ClientBase): Promise<void> {
  for (const [index, user] of Object.values(users).entries()) {
    await client.query(
      `INSERT INTO users (id, email, password_hash, name, city, role, email_verified, created_at)
       VALUES ($1, $2, crypt($3, gen_salt('bf', 8)), $4, $5, $6, true, $7)`,
      [
        user.id,
        user.email,
        SEED_PASSWORD,
        user.name,
        user.city,
        user.role,
        at(-720 + index),
      ],
    );
  }
}

async function seedCategories(
  client: pg.ClientBase,
): Promise<Map<string, number>> {
  const ids = new Map<string, number>();
  for (const category of CATEGORIES) {
    const { rows } = await client.query<{ id: number }>(
      "INSERT INTO categories (name, slug) VALUES ($1, $2) RETURNING id",
      [category.name, category.slug],
    );
    const row = rows[0];
    if (row) ids.set(category.slug, row.id);
  }
  return ids;
}

async function seedListings(
  client: pg.ClientBase,
  categoryIds: Map<string, number>,
  assetsUrl: string,
): Promise<void> {
  for (const [index, listing] of listings.entries()) {
    await client.query(
      `INSERT INTO listings (id, user_id, title, description, price, category_id, city, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8)`,
      [
        listing.id,
        userId(listing.owner),
        listing.title,
        listing.description,
        listing.price,
        categoryIds.get(listing.category) ?? null,
        listing.city,
        at(-index),
      ],
    );
    for (let position = 0; position < listing.images; position += 1) {
      await client.query(
        "INSERT INTO listing_images (listing_id, url, position) VALUES ($1, $2, $3)",
        [listing.id, imageUrl(assetsUrl, listing, position), position],
      );
    }
  }
}

async function seedActivity(client: pg.ClientBase): Promise<void> {
  for (const [index, listing] of fixtures.demoFavorites.entries()) {
    await client.query(
      "INSERT INTO favorites (user_id, listing_id, created_at) VALUES ($1, $2, $3)",
      [userId("demo"), listing.id, at(1 + index)],
    );
  }

  const { listing, messages } = fixtures.conversation;
  for (const [index, message] of messages.entries()) {
    const from = message.from;
    const to: SeedUserKey = from === "demo" ? "seller" : "demo";
    const isLast = index === messages.length - 1;
    await client.query(
      `INSERT INTO messages (listing_id, sender_id, receiver_id, body, created_at, read_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        listing.id,
        userId(from),
        userId(to),
        message.text,
        at(2 + index * 0.25),
        isLast ? null : at(2 + index * 0.25 + 0.1),
      ],
    );
  }

  const { listingReport, userReport } = fixtures;
  await client.query(
    "INSERT INTO reports (listing_id, reporter_id, reason, created_at) VALUES ($1, $2, $3, $4)",
    [
      listingReport.listing.id,
      userId(listingReport.reporter),
      listingReport.reason,
      at(4),
    ],
  );
  await client.query(
    "INSERT INTO user_reports (reported_id, reporter_id, reason, created_at) VALUES ($1, $2, $3, $4)",
    [
      userId(userReport.reported),
      userId(userReport.reporter),
      userReport.reason,
      at(5),
    ],
  );
}

export async function seed(
  databaseUrl: string,
  assetsUrl: string,
): Promise<void> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query("BEGIN");
    await truncateAll(client);
    await seedUsers(client);
    const categoryIds = await seedCategories(client);
    await seedListings(client, categoryIds, assetsUrl);
    await seedActivity(client);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}
