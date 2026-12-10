import { type ApiClient, isHttpStatus } from "@marketplace/api-client";

export async function isFavoriteTargetGone(
  api: ApiClient,
  error: unknown,
  listingId: string,
  favorite: boolean,
): Promise<boolean> {
  if (isHttpStatus(error, 404)) return true;
  if (!favorite || !isHttpStatus(error, 500)) return false;
  try {
    await api.listings.get(listingId);
    return false;
  } catch (lookupError) {
    return isHttpStatus(lookupError, 404);
  }
}
