import {
  useFavoriteIds as useFavoriteIdsQuery,
  useToggleFavorite,
} from "@marketplace/api-client/query";
import { useCallback, useEffect } from "react";
import { describeApiError } from "@/data";
import { useRequireAuth, useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { showToast } from "@/ui";
import { favoritesCopy } from "../model/copy";
import {
  setPendingFavorite,
  takePendingFavorite,
  usePendingFavorite,
} from "../model/intent";
import { useIsOnline } from "./useIsOnline";

export function useFavoriteIds() {
  const { status } = useSession();
  return useFavoriteIdsQuery({ enabled: status === "signedIn" });
}

export function useIsFavorite(listingId: string): boolean {
  const { status } = useSession();
  const ids = useFavoriteIds();
  return status === "signedIn" && (ids.data?.has(listingId) ?? false);
}

export interface FavoriteToggleOptions {
  returnTo?: string;
  undoOnRemove?: boolean;
}

export interface FavoriteToggle {
  favorited: boolean;
  pending: boolean;
  toggle: (next: boolean) => Promise<void>;
}

export function useFavoriteToggle(
  listingId: string,
  { returnTo, undoOnRemove = false }: FavoriteToggleOptions = {},
): FavoriteToggle {
  const { status } = useSession();
  const signedIn = status === "signedIn";
  const ids = useFavoriteIds();
  const idsLoaded = signedIn && ids.data !== undefined;
  const favorited = idsLoaded && (ids.data?.has(listingId) ?? false);
  const requireAuth = useRequireAuth();
  const online = useIsOnline();
  const pendingIntent = usePendingFavorite();
  const { mutateAsync, isPending } = useToggleFavorite(listingId);

  const apply = useCallback(
    async (next: boolean, onDone?: () => void) => {
      try {
        await mutateAsync({ listingId, favorite: next });
        onDone?.();
      } catch (error) {
        haptics.notify("error");
        const gone = describeApiError(error).kind === "not_found";
        showToast({
          message: gone ? favoritesCopy.gone : favoritesCopy.failed,
          tone: "danger",
        });
      }
    },
    [mutateAsync, listingId],
  );

  const toggle = useCallback(
    async (next: boolean) => {
      if (!signedIn) {
        if (next) setPendingFavorite(listingId);
        const allowed = await requireAuth(returnTo ? { returnTo } : undefined);
        if (!allowed) return;
        takePendingFavorite(listingId);
      }
      if (!online) {
        showToast({ message: favoritesCopy.offline });
        return;
      }
      if (!next && undoOnRemove) {
        showToast({
          message: favoritesCopy.removed,
          action: {
            label: favoritesCopy.undo,
            onPress: () => {
              apply(true);
            },
          },
        });
      }
      await apply(next);
    },
    [signedIn, listingId, requireAuth, returnTo, online, undoOnRemove, apply],
  );

  useEffect(() => {
    if (!idsLoaded || pendingIntent !== listingId) return;
    if (!takePendingFavorite(listingId)) return;
    if (favorited) {
      showToast({ message: favoritesCopy.added, tone: "success" });
      return;
    }
    apply(true, () => {
      haptics.notify("success");
      showToast({ message: favoritesCopy.added, tone: "success" });
    });
  }, [idsLoaded, pendingIntent, listingId, favorited, apply]);

  return { favorited, pending: isPending, toggle };
}

export function queueFavoriteIntent(listingId: string): void {
  setPendingFavorite(listingId);
}
