import { envList, features } from "../config/env.js";
import { pool } from "../db/pool.js";
import { HttpError } from "../http/errors.js";
import { PROHIBITED_CATEGORY_SLUGS, PROHIBITED_TERMS } from "./terms.js";

export type FilteredField = "title" | "description" | "body" | "categoryId";

const MESSAGES: Record<FilteredField, string> = {
  title: "This listing mentions an item that isn't allowed on MarketPlace.",
  description:
    "This listing mentions an item that isn't allowed on MarketPlace.",
  body: "This message contains content that isn't allowed.",
  categoryId: "Items in this category aren't allowed on MarketPlace.",
};

export function normalizeText(text: string): string {
  const tokens = text
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 0);

  const merged: string[] = [];
  let run = "";
  for (const token of tokens) {
    if (token.length === 1) {
      run += token;
      continue;
    }
    if (run) merged.push(run);
    run = "";
    merged.push(token);
  }
  if (run) merged.push(run);
  return ` ${merged.join(" ")} `;
}

function blockedTerms(): string[] {
  return [...PROHIBITED_TERMS, ...envList("CONTENT_FILTER_EXTRA_TERMS")]
    .map((term) => normalizeText(term).trim())
    .filter((term) => term.length > 0);
}

export function containsBlockedTerm(text: string): boolean {
  const haystack = normalizeText(text);
  return blockedTerms().some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(` ${escaped}(s|es)? `).test(haystack);
  });
}

function reject(field: FilteredField): never {
  throw new HttpError(400, MESSAGES[field], {
    code: "CONTENT_REJECTED",
    field,
  });
}

export async function assertListingAllowed(listing: {
  title: string;
  description: string;
  categoryId: number;
}): Promise<void> {
  if (!features.contentFilter()) return;
  if (containsBlockedTerm(listing.title)) reject("title");
  if (containsBlockedTerm(listing.description)) reject("description");

  const result = await pool.query<{ slug: string }>(
    "SELECT slug FROM categories WHERE id = $1",
    [listing.categoryId],
  );
  const slug = result.rows[0]?.slug;
  if (slug && PROHIBITED_CATEGORY_SLUGS.includes(slug)) reject("categoryId");
}

export function assertMessageAllowed(body: string): void {
  if (!features.contentFilter()) return;
  if (containsBlockedTerm(body)) reject("body");
}
