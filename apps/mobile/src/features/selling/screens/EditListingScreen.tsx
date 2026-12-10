import { useListing } from "@marketplace/api-client/query";
import { Stack, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo } from "react";
import { z } from "zod";
import { useRequireAuth, useSession } from "@/features/session";
import { haptics } from "@/platform/haptics";
import { ErrorState, KeyboardScreen, showToast, useErrorDescriber } from "@/ui";
import {
  closeEditor,
  ListingEditorSkeleton,
  ListingEditorView,
} from "../components/ListingEditorView";
import { nextPhotoKey } from "../hooks/stores";
import { useIsOnline } from "../hooks/useIsOnline";
import { sellCopy } from "../model/copy";
import { listingFormFromDetail } from "../model/listingForm";
import { existingPhotos } from "../model/photos";
import { listingHref } from "./CreateListingScreen";

export const editListingRouteParams = z.object({ id: z.uuid() });

export type EditListingScreenProps = { id: string | null };

export function EditListingScreen({ id }: EditListingScreenProps) {
  const router = useRouter();
  const { status, user } = useSession();
  const requireAuth = useRequireAuth();
  const online = useIsOnline();
  const describe = useErrorDescriber();
  const query = useListing(id ?? "");
  const listing = query.data;
  const userId = status === "signedIn" ? (user?.id ?? null) : null;
  const notOwner =
    listing !== undefined &&
    userId !== null &&
    listing.seller?.id !== userId &&
    user?.role !== "admin";
  const gone =
    id === null ||
    (query.status === "error" && describe(query.error).kind === "not_found");

  useEffect(() => {
    if (status === "signedOut") {
      requireAuth({ returnTo: id ? `/listings/${id}/edit` : "/sell" });
    }
  }, [status, requireAuth, id]);

  useEffect(() => {
    if (gone) {
      haptics.notify("error");
      showToast({ message: sellCopy.listingGone, tone: "danger" });
      closeEditor(router);
    } else if (notOwner && id) {
      showToast({ message: sellCopy.noPermission, tone: "danger" });
      router.replace(listingHref(id));
    }
  }, [gone, notOwner, id, router]);

  const onDone = useCallback(() => closeEditor(router), [router]);
  const onGone = useCallback(() => closeEditor(router), [router]);

  const originalUrls = useMemo(
    () =>
      listing
        ? [...listing.images]
            .sort((a, b) => a.position - b.position)
            .map((image) => image.url)
        : [],
    [listing],
  );

  if (!userId || !listing || gone || notOwner) {
    if (query.status === "error" && !gone) {
      return (
        <>
          <Stack.Screen
            options={{
              headerShown: true,
              title: sellCopy.editTitle,
              presentation: "modal",
            }}
          />
          <KeyboardScreen>
            <ErrorState
              kind={online ? describe(query.error).kind : "offline"}
              onRetry={() => query.refetch()}
              retrying={query.isFetching}
            />
          </KeyboardScreen>
        </>
      );
    }
    return <ListingEditorSkeleton title={sellCopy.editTitle} />;
  }

  return (
    <ListingEditorView
      key={listing.id}
      mode="edit"
      userId={userId}
      listingId={listing.id}
      initialValues={listingFormFromDetail(listing)}
      initialPhotos={() => existingPhotos(listing.images, nextPhotoKey)}
      originalUrls={originalUrls}
      onDone={onDone}
      onGone={onGone}
    />
  );
}
