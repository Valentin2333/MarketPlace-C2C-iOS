import { isHttpStatus } from "@marketplace/api-client";
import {
  removeListingFromCaches,
  useApiClient,
  useDeleteListing,
} from "@marketplace/api-client/query";
import type { ListingSummary } from "@marketplace/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { env } from "@/config/env";
import { haptics } from "@/platform/haptics";
import { confirm, type MenuAction, showToast } from "@/ui";
import { shareLink } from "../media/share";
import { sellCopy } from "../model/copy";
import { mapSubmitError } from "../model/listingForm";

export function listingWebUrl(id: string): string {
  return `${env.webUrl.replace(/\/$/, "")}/listings/${id}`;
}

export interface ListingActions {
  deletingId: string | null;
  edit: (id: string) => void;
  share: (listing: ListingSummary) => Promise<void>;
  remove: (listing: ListingSummary) => Promise<void>;
  menuFor: (listing: ListingSummary, online: boolean) => MenuAction[];
}

export function useListingActions(): ListingActions {
  const router = useRouter();
  const api = useApiClient();
  const deleteListing = useDeleteListing();
  const queryClient = useQueryClient();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const edit = useCallback(
    (id: string) => router.push(`/listings/${id}/edit`),
    [router],
  );

  const share = useCallback(async (listing: ListingSummary) => {
    const outcome = await shareLink(listingWebUrl(listing.id), listing.title);
    if (outcome === "copied") {
      showToast({ message: sellCopy.linkCopied, tone: "success" });
    } else if (outcome === "failed") {
      showToast({ message: sellCopy.shareFailed, tone: "danger" });
    }
  }, []);

  const remove = useCallback(
    async (listing: ListingSummary) => {
      const confirmed = await confirm({
        title: sellCopy.deleteTitle,
        message: sellCopy.deleteMessage,
        confirmLabel: sellCopy.delete,
        destructive: true,
      });
      if (!confirmed) return;
      setDeletingId(listing.id);
      try {
        await deleteListing.mutateAsync(listing.id);
        const urls = listing.images.map((image) => image.url);
        if (urls.length > 0) api.uploads.delete(urls).catch(() => undefined);
        haptics.notify("success");
        showToast({ message: sellCopy.listingDeleted, tone: "success" });
      } catch (error) {
        if (isHttpStatus(error, 404)) {
          removeListingFromCaches(queryClient, listing.id);
          showToast({ message: sellCopy.listingGone, tone: "info" });
          return;
        }
        haptics.notify("error");
        const view = mapSubmitError(error, "edit");
        showToast({
          message:
            view.kind === "forbidden" ? view.message : sellCopy.deleteFailed,
          tone: "danger",
        });
      } finally {
        setDeletingId(null);
      }
    },
    [api, deleteListing, queryClient],
  );

  const menuFor = useCallback(
    (listing: ListingSummary, online: boolean): MenuAction[] => [
      {
        key: "edit",
        label: sellCopy.edit,
        icon: "edit",
        disabled: !online,
        onPress: () => edit(listing.id),
      },
      {
        key: "share",
        label: sellCopy.share,
        icon: "share",
        onPress: () => {
          share(listing);
        },
      },
      {
        key: "delete",
        label: sellCopy.delete,
        icon: "trash",
        destructive: true,
        disabled: !online,
        onPress: () => {
          remove(listing);
        },
      },
    ],
    [edit, remove, share],
  );

  return { deletingId, edit, share, remove, menuFor };
}
