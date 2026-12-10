import "dotenv/config";
import { isMainModule } from "./demoGuard.js";

export interface Queryable {
  query: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rowCount: number | null }>;
}

export const CATEGORIES: readonly { name: string; slug: string }[] = [
  { name: "Electronics", slug: "electronics" },
  { name: "Phones & Tablets", slug: "phones-tablets" },
  { name: "Computers", slug: "computers" },
  { name: "Home & Garden", slug: "home-garden" },
  { name: "Furniture", slug: "furniture" },
  { name: "Clothing", slug: "clothing" },
  { name: "Shoes & Accessories", slug: "shoes-accessories" },
  { name: "Kids & Baby", slug: "kids-baby" },
  { name: "Sports & Outdoors", slug: "sports-outdoors" },
  { name: "Bikes", slug: "bikes" },
  { name: "Cars & Parts", slug: "cars-parts" },
  { name: "Books", slug: "books" },
  { name: "Music & Instruments", slug: "music-instruments" },
  { name: "Games & Consoles", slug: "games-consoles" },
  { name: "Collectibles", slug: "collectibles" },
  { name: "Pets", slug: "pets" },
  { name: "Other", slug: "other" },
];

export async function seedCategories(db: Queryable): Promise<number> {
  let inserted = 0;
  for (const category of CATEGORIES) {
    const result = await db.query(
      "INSERT INTO categories (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO NOTHING",
      [category.name, category.slug],
    );
    inserted += result.rowCount ?? 0;
  }
  return inserted;
}

async function main(): Promise<void> {
  const { pool } = await import("../src/db/pool.js");
  try {
    const inserted = await seedCategories(pool);
    console.log(
      `Categories: ${inserted} inserted, ${CATEGORIES.length - inserted} already present.`,
    );
  } finally {
    await pool.end();
  }
}

if (isMainModule(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
