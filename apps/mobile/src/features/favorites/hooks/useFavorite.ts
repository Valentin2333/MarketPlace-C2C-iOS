import {
  useApiClient,
  useFavoriteIds as useFavoriteIdsQuery,
  useToggleFavorite,
} from "@marketplace/api-client/query";
import { useCallback } from "react";
import { useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { showToast } from "@/ui";
import { favoritesCopy } from "../model/copy";
import { useAuthGate } from "../model/gate";
import { isFavoriteTargetGone } from "../model/gone";
import { clearPendingFavorite, setPendingFavorite } from "../model/intent";

export function useFavoriteIds() {
  const { status } = useSession();
  return useFavoriteIdsQuery({ enabled: status === "signedIn" });
}

const noFavorites: ReadonlySet<string> = new Set();

export function useFavoriteIdSet(): ReadonlySet<string> {
  const { status } = useSession();
  const ids = useFavoriteIds();
  return status === "signedIn" ? (ids.data ?? noFavorites) : noFavorites;
}

export function useReportFavoriteError() {
  const api = useApiClient();
  return useCallback(
    async (error: unknown, listingId: string, favorite: boolean) => {
      haptics.notify("error");
      const gone = await isFavoriteTargetGone(api, error, listingId, favorite);
      showToast({
        message: gone ? favoritesCopy.gone : favoritesCopy.failed,
        tone: "danger",
      });
    },
    [api],
  );
}

export interface FavoriteToggleOptions {
  undoOnRemove?: boolean;
}

export function useFavoriteToggle(
  listingId: string,
  { undoOnRemove = false }: FavoriteToggleOptions = {},
): (next: boolean) => Promise<void> {
  const gate = useAuthGate();
  const reportError = useReportFavoriteError();
  const { mutateAsync } = useToggleFavorite(listingId);

  const apply = useCallback(
    async (next: boolean) => {
      try {
        await mutateAsync({ listingId, favorite: next });
      } catch (error) {
        await reportError(error, listingId, next);
      }
    },
    [mutateAsync, listingId, reportError],
  );

  return useCallback(
    async (next: boolean) => {
      if (!gate.isSignedIn()) {
        if (next) setPendingFavorite(listingId);
        const allowed = await gate.requireAuth();
        if (!allowed) return;
        clearPendingFavorite();
      }
      if (!gate.isOnline()) {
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
    [gate, listingId, undoOnRemove, apply],
  );
}
