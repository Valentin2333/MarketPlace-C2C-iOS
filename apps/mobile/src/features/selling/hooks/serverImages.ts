import { type ApiClient, ApiError } from "@marketplace/api-client";
import type { ListingSummary } from "@marketplace/shared";

const PAGE_SIZE = 50;
const MAX_PAGES = 10;

export async function recentUserListings(
  api: ApiClient,
  userId: string,
): Promise<ListingSummary[]> {
  const page = await api.listings.list({ userId, sort: "newest", limit: 10 });
  return page.listings;
}

export async function userListingImageUrls(
  api: ApiClient,
  userId: string,
): Promise<string[]> {
  const urls: string[] = [];
  let cursor: string | undefined;
  for (let index = 0; index < MAX_PAGES; index += 1) {
    const page = await api.listings.list({
      userId,
      sort: "newest",
      limit: PAGE_SIZE,
      pagination: "cursor",
      ...(cursor ? { cursor } : {}),
    });
    for (const listing of page.listings) {
      for (const image of listing.images) urls.push(image.url);
    }
    if (!page.nextCursor) return urls;
    cursor = page.nextCursor;
  }
  throw new Error("too many listings to verify uploads");
}

export async function listingImageUrls(
  api: ApiClient,
  listingId: string,
): Promise<string[]> {
  try {
    const { listing } = await api.listings.get(listingId);
    return listing.images.map((image) => image.url);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  }
}
