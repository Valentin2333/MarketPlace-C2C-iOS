export const FAVORITE_INTENT_TTL_MS = 10 * 60 * 1000;

type PendingFavorite = { listingId: string; createdAt: number };

let pending: PendingFavorite | null = null;

export function setPendingFavorite(listingId: string, now = Date.now()): void {
  pending = { listingId, createdAt: now };
}

export function clearPendingFavorite(): void {
  pending = null;
}

export function hasPendingFavorite(): boolean {
  return pending !== null;
}

export function takePendingFavorite(now = Date.now()): string | null {
  const intent = pending;
  pending = null;
  if (intent === null) return null;
  if (now - intent.createdAt > FAVORITE_INTENT_TTL_MS) return null;
  return intent.listingId;
}
