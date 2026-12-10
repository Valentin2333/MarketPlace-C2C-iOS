import { useDeleteListing } from "@marketplace/api-client/query";
import { useRouter } from "expo-router";
import { useCallback } from "react";
import { describeApiError } from "@/data";
import { useIsOnline } from "@/features/favorites";
import { useRequireAuth } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { confirm, showToast } from "@/ui";
import { listingsCopy } from "../model/copy";
import { routes } from "../model/routes";
import { shareUrl } from "../model/share";

export function useListingActions() {
  const router = useRouter();
  const requireAuth = useRequireAuth();

  const share = useCallback((id: string, title: string) => {
    shareUrl(`/listings/${id}`, title);
  }, []);

  const report = useCallback(
    async (id: string) => {
      const target = routes.reportListing(id);
      if (!(await requireAuth({ returnTo: `/listings/${id}` }))) return;
      router.push(target);
    },
    [requireAuth, router],
  );

  const message = useCallback(
    async (id: string, sellerId: string) => {
      if (!(await requireAuth({ returnTo: `/listings/${id}` }))) return;
      router.push(routes.thread(id, sellerId));
    },
    [requireAuth, router],
  );

  const edit = useCallback(
    (id: string) => router.push(routes.edit(id)),
    [router],
  );

  return { share, report, message, edit };
}

export function useRemoveListing() {
  const online = useIsOnline();
  const { mutateAsync: deleteListing, isPending: deleting } =
    useDeleteListing();

  const remove = useCallback(
    async (id: string, onDeleted: () => void) => {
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
        onDeleted();
      } catch (error) {
        const { kind } = describeApiError(error);
        if (kind === "not_found") {
          showToast({ message: listingsCopy.goneAlready });
          onDeleted();
          return;
        }
        haptics.notify("error");
        showToast({
          message:
            kind === "forbidden"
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
