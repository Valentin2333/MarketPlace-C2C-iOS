import { isHttpStatus } from "@marketplace/api-client";
import { useDeleteListing } from "@marketplace/api-client/query";
import { useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { describeApiError } from "@/data";
import { useAuthGate, useIsOnline } from "@/features/favorites";
import { reportListingHref } from "@/features/moderation";
import { haptics } from "@/platform/haptics";
import { confirm, showToast } from "@/ui";
import { listingsCopy } from "../model/copy";
import { routes } from "../model/routes";
import { shareUrl } from "../model/share";

export function useRemoveListing() {
  const online = useIsOnline();
  const { mutateAsync: deleteListing, isPending: deleting } =
    useDeleteListing();

  const remove = useCallback(
    async (id: string, onDeleted?: () => void) => {
      if (!online) {
        showToast({ message: listingsCopy.offlineAction });
        return;
      }
      const confirmed = await confirm({
        title: listingsCopy.deleteTitle,
        message: listingsCopy.deleteBody,
        confirmLabel: listingsCopy.delete,
        destructive: true,
      });
      if (!confirmed) return;
      try {
        await deleteListing(id);
        haptics.notify("success");
        showToast({ message: listingsCopy.deleted, tone: "success" });
        onDeleted?.();
      } catch (error) {
        if (isHttpStatus(error, 404)) {
          showToast({ message: listingsCopy.goneAlready });
          onDeleted?.();
          return;
        }
        haptics.notify("error");
        showToast({
          message:
            describeApiError(error).kind === "forbidden"
              ? listingsCopy.noPermission
              : listingsCopy.deleteFailed,
          tone: "danger",
        });
      }
    },
    [online, deleteListing],
  );

  return { remove, deleting };
}

export interface ListingActions {
  open: (id: string) => void;
  share: (id: string, title: string) => void;
  report: (id: string) => Promise<void>;
  message: (id: string, sellerId: string) => Promise<void>;
  edit: (id: string) => void;
  remove: (id: string, onDeleted?: () => void) => Promise<void>;
}

export function useListingActions(): {
  actions: ListingActions;
  deleting: boolean;
} {
  const router = useRouter();
  const gate = useAuthGate();
  const { remove, deleting } = useRemoveListing();

  const actions = useMemo<ListingActions>(
    () => ({
      open: (id) => router.push(routes.listing(id)),
      share: (id, title) => {
        shareUrl(`/listings/${id}`, title);
      },
      report: async (id) => {
        if (!(await gate.requireAuth(`/listings/${id}`))) return;
        router.push(reportListingHref(id));
      },
      message: async (id, sellerId) => {
        if (!(await gate.requireAuth(`/listings/${id}`))) return;
        router.push(routes.thread(id, sellerId));
      },
      edit: (id) => router.push(routes.edit(id)),
      remove,
    }),
    [router, gate, remove],
  );

  return { actions, deleting };
}
