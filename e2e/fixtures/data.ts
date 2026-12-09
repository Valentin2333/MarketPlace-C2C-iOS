export const SEED_PASSWORD = "Marketplace-e2e-1";

export interface SeedUser {
  id: string;
  email: string;
  name: string;
  city: string;
  role: "user" | "admin";
}

function uuid(group: number, index: number): string {
  const tail = index.toString(16).padStart(12, "0");
  return `00000000-0000-4000-8${group.toString(16).padStart(3, "0")}-${tail}`;
}

export const users = {
  demo: {
    id: uuid(1, 1),
    email: "demo@example.com",
    name: "Demo Buyer",
    city: "Sofia",
    role: "user",
  },
  seller: {
    id: uuid(1, 2),
    email: "seller@example.com",
    name: "Maria Seller",
    city: "Plovdiv",
    role: "user",
  },
  admin: {
    id: uuid(1, 3),
    email: "admin@example.com",
    name: "Alex Admin",
    city: "Varna",
    role: "admin",
  },
} as const satisfies Record<string, SeedUser>;

export type SeedUserKey = keyof typeof users;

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

export interface SeedListing {
  id: string;
  owner: SeedUserKey;
  title: string;
  description: string;
  price: number | null;
  category: string;
  city: string;
  images: number;
}

const rows: ReadonlyArray<
  readonly [SeedUserKey, string, number | null, string, string, number]
> = [
  ["seller", "City bike, 28 inch", 180, "bikes", "Plovdiv", 3],
  ["seller", "Mountain bike helmet", 35, "sports-outdoors", "Plovdiv", 1],
  ["seller", "iPhone 14, 128 GB", 520, "phones-tablets", "Plovdiv", 2],
  ["seller", "Oak dining table", 240, "furniture", "Plovdiv", 2],
  ["seller", "Acoustic guitar", 150, "music-instruments", "Sofia", 1],
  ["seller", "Board game bundle", 40, "games-consoles", "Sofia", 1],
  ["seller", "Winter jacket, size M", 60, "clothing", "Plovdiv", 2],
  ["seller", "Children's scooter", 25, "kids-baby", "Plovdiv", 1],
  ["seller", "Espresso machine", 210, "electronics", "Plovdiv", 2],
  ["seller", "Vintage vinyl records", 90, "collectibles", "Sofia", 3],
  ["seller", "Laptop stand", 20, "computers", "Plovdiv", 1],
  ["seller", "Garden hose, 25 m", 18, "home-garden", "Plovdiv", 1],
  ["seller", "Running shoes, 42", 45, "shoes-accessories", "Plovdiv", 1],
  ["seller", "Free moving boxes", null, "other", "Plovdiv", 0],
  ["demo", "Road bike, carbon frame", 900, "bikes", "Sofia", 3],
  ["demo", "Paperback novels, set of 10", 15, "books", "Sofia", 1],
  ["demo", "Mechanical keyboard", 70, "computers", "Sofia", 2],
  ["demo", "Bookshelf, white", 55, "furniture", "Sofia", 1],
  ["admin", "Car roof box", 130, "cars-parts", "Varna", 2],
  ["admin", "Dog bed, large", 30, "pets", "Varna", 1],
];

export const listings: readonly SeedListing[] = rows.map(
  ([owner, title, price, category, city, images], index) => ({
    id: uuid(2, index + 1),
    owner,
    title,
    description: `${title}. Seeded listing ${index + 1} for the end-to-end tests.`,
    price,
    category,
    city,
    images,
  }),
);

function listingAt(index: number): SeedListing {
  const listing = listings[index];
  if (!listing) throw new Error(`No seeded listing at ${index}`);
  return listing;
}

export const fixtures = {
  sellerBike: listingAt(0),
  sellerPhone: listingAt(2),
  reportedListing: listingAt(5),
  demoRoadBike: listingAt(14),
  demoFavorites: [listingAt(0), listingAt(3), listingAt(8)],
  conversation: {
    listing: listingAt(0),
    messages: [
      { from: "demo", text: "Hi! Is the city bike still available?" },
      { from: "seller", text: "Yes, it is. Do you want to see it?" },
      { from: "demo", text: "Great. Could I come by on Saturday?" },
      { from: "seller", text: "Saturday works. Around 11?" },
    ],
  },
  listingReport: { listing: listingAt(5), reporter: "demo", reason: "scam" },
  userReport: {
    reported: "seller",
    reporter: "demo",
    reason: "Asked to pay outside the app",
  },
} as const;

export function imageUrl(
  assetsUrl: string,
  listing: SeedListing,
  position: number,
): string {
  const slug = listing.id.slice(-4);
  return `${assetsUrl}/placeholder/listing-${slug}-${position + 1}.svg`;
}
