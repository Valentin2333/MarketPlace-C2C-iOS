import "dotenv/config";
import type { PoolClient } from "pg";
import { hashPassword } from "../src/auth/password.js";
import {
  assertDemoDatabase,
  DemoGuardError,
  demoUserPassword,
  isMainModule,
} from "./demoGuard.js";
import { seedCategories } from "./seedCategories.js";

export const DEMO_REVIEW_EMAIL = "demo@example.com";
export const DEMO_ADMIN_EMAIL = "admin@example.com";

const USERS = [
  {
    key: "demo",
    email: DEMO_REVIEW_EMAIL,
    name: "Demo Reviewer",
    city: "Sofia",
    role: "user",
  },
  {
    key: "admin",
    email: DEMO_ADMIN_EMAIL,
    name: "Demo Admin",
    city: "Sofia",
    role: "admin",
  },
  {
    key: "maria",
    email: "maria@example.com",
    name: "Maria Ivanova",
    city: "Plovdiv",
    role: "user",
  },
  {
    key: "georgi",
    email: "georgi@example.com",
    name: "Georgi Dimitrov",
    city: "Varna",
    role: "user",
  },
  {
    key: "elena",
    email: "elena@example.com",
    name: "Elena Petrova",
    city: "Burgas",
    role: "user",
  },
] as const;

type UserKey = (typeof USERS)[number]["key"];

const ITEMS: readonly [string, string, number][] = [
  ["electronics", "Bluetooth speaker", 45],
  ["electronics", "Noise-cancelling headphones", 120],
  ["electronics", "4K action camera", 95],
  ["phones-tablets", "iPhone 13, 128 GB", 520],
  ["phones-tablets", "iPad Air with case", 380],
  ["phones-tablets", "Android tablet 10 inch", 140],
  ["computers", "MacBook Air M1", 690],
  ["computers", "Mechanical keyboard", 60],
  ["computers", "27 inch monitor", 150],
  ["home-garden", "Cordless drill set", 70],
  ["home-garden", "Garden hose reel", 25],
  ["home-garden", "Espresso machine", 160],
  ["furniture", "Oak dining table", 300],
  ["furniture", "Office chair", 85],
  ["furniture", "Bookshelf, white", 40],
  ["clothing", "Winter jacket, size M", 55],
  ["clothing", "Wool sweater", 30],
  ["shoes-accessories", "Running shoes, size 42", 50],
  ["shoes-accessories", "Leather backpack", 75],
  ["kids-baby", "Baby stroller", 140],
  ["kids-baby", "LEGO city set", 35],
  ["sports-outdoors", "Camping tent for 4", 110],
  ["sports-outdoors", "Yoga mat", 15],
  ["sports-outdoors", "Dumbbell set 20 kg", 60],
  ["bikes", "City bike, 28 inch", 210],
  ["bikes", "Kids bike, 16 inch", 65],
  ["cars-parts", "Winter tyres 205/55 R16", 180],
  ["cars-parts", "Roof box", 120],
  ["books", "Cookbook collection", 20],
  ["books", "Sci-fi paperback bundle", 18],
  ["music-instruments", "Acoustic guitar", 130],
  ["music-instruments", "Digital piano", 350],
  ["games-consoles", "PlayStation 5 with two controllers", 420],
  ["games-consoles", "Nintendo Switch Lite", 160],
  ["collectibles", "Vintage postcards", 25],
  ["collectibles", "Vinyl records lot", 90],
  ["pets", "Cat scratching tree", 35],
  ["pets", "Dog crate, large", 55],
  ["other", "Board games bundle", 40],
  ["other", "Moving boxes, 20 pcs", 10],
];

const SELLERS: readonly UserKey[] = ["maria", "georgi", "elena", "demo"];

export interface DemoSeedResult {
  users: number;
  listings: number;
  messages: number;
  favorites: number;
  reports: number;
}

export async function insertDemoData(
  client: PoolClient,
  password: string,
): Promise<DemoSeedResult> {
  await seedCategories(client);
  const passwordHash = await hashPassword(password);

  const userIds = {} as Record<UserKey, string>;
  for (const user of USERS) {
    const result = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, name, city, role, email_verified)
         VALUES ($1, $2, $3, $4, $5, true)
         RETURNING id`,
      [user.email, passwordHash, user.name, user.city, user.role],
    );
    userIds[user.key] = result.rows[0].id;
  }

  const categories = await client.query<{ id: number; slug: string }>(
    "SELECT id, slug FROM categories",
  );
  const categoryIds = new Map(categories.rows.map((row) => [row.slug, row.id]));
  const cities = new Map(USERS.map((user) => [user.key, user.city]));

  const listings: { id: string; seller: UserKey }[] = [];
  for (const [index, [slug, title, price]] of ITEMS.entries()) {
    const seller = SELLERS[index % SELLERS.length];
    const result = await client.query<{ id: string }>(
      `INSERT INTO listings (user_id, title, description, price, category_id, city, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, now() - make_interval(hours => $7))
         RETURNING id`,
      [
        userIds[seller],
        title,
        `${title} in good condition. Pick-up in ${cities.get(seller)} or shipping by courier.`,
        price,
        categoryIds.get(slug) ?? null,
        cities.get(seller),
        index * 5,
      ],
    );
    listings.push({ id: result.rows[0].id, seller });
  }

  const conversations: [number, UserKey, string[]][] = [
    [
      0,
      "demo",
      [
        "Hi! Is the speaker still available?",
        "Yes, it is. When would you like to pick it up?",
        "Tomorrow evening works for me.",
      ],
    ],
    [1, "demo", ["Would you take 110 for the headphones?", "I can do 115."]],
    [
      3,
      "maria",
      [
        "Hello, does the iPad come with a charger?",
        "It does, and the case too.",
      ],
    ],
    [2, "elena", ["Is the camera waterproof?"]],
  ];
  let messageCount = 0;
  for (const [listingIndex, buyer, bodies] of conversations) {
    const listing = listings[listingIndex];
    const buyerId = userIds[buyer];
    const sellerId = userIds[listing.seller];
    for (const [turn, body] of bodies.entries()) {
      const fromBuyer = turn % 2 === 0;
      await client.query(
        `INSERT INTO messages (listing_id, sender_id, receiver_id, body, created_at, read_at)
           VALUES ($1, $2, $3, $4, now() - make_interval(mins => $5), $6)`,
        [
          listing.id,
          fromBuyer ? buyerId : sellerId,
          fromBuyer ? sellerId : buyerId,
          body,
          (bodies.length - turn) * 7,
          turn < bodies.length - 1 ? new Date() : null,
        ],
      );
      messageCount += 1;
    }
  }

  const favorites: [UserKey, number][] = [
    ["demo", 6],
    ["demo", 12],
    ["demo", 24],
    ["maria", 1],
    ["georgi", 2],
  ];
  for (const [userKey, listingIndex] of favorites) {
    await client.query(
      "INSERT INTO favorites (user_id, listing_id) VALUES ($1, $2)",
      [userIds[userKey], listings[listingIndex].id],
    );
  }

  await client.query(
    "INSERT INTO reports (listing_id, reporter_id, reason) VALUES ($1, $2, 'scam')",
    [listings[34].id, userIds.demo],
  );

  return {
    users: USERS.length,
    listings: listings.length,
    messages: messageCount,
    favorites: favorites.length,
    reports: 1,
  };
}

export async function seedDemo(
  client: PoolClient,
  password: string,
): Promise<DemoSeedResult> {
  const existing = await client.query("SELECT 1 FROM users WHERE email = $1", [
    DEMO_REVIEW_EMAIL,
  ]);
  if (existing.rowCount) {
    throw new DemoGuardError(
      "Demo data already present; run demo:reset to start over",
    );
  }
  await client.query("BEGIN");
  try {
    const result = await insertDemoData(client, password);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

async function main(): Promise<void> {
  const host = assertDemoDatabase(process.env);
  const password = demoUserPassword(process.env);
  const { pool } = await import("../src/db/pool.js");
  const client = await pool.connect();
  try {
    const result = await seedDemo(client, password);
    console.log(`Seeded demo data on ${host}:`, result);
  } finally {
    client.release();
    await pool.end();
  }
}

if (isMainModule(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
