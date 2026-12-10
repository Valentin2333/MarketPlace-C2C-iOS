import { type Href, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useRequireAuth, useSession } from "@/features/session";
import { showToast } from "@/ui";
import {
  ListingEditorSkeleton,
  ListingEditorView,
} from "../components/ListingEditorView";
import { draftStore, nextPhotoKey } from "../hooks/stores";
import { sellCopy } from "../model/copy";
import {
  draftFormValues,
  draftPhotos,
  type ListingDraft,
} from "../model/draft";
import { emptyListingForm } from "../model/listingForm";

type DraftState =
  | { status: "loading" }
  | { status: "ready"; userId: string; draft: ListingDraft | null };

export const NEW_LISTING_PATH = "/sell/new";

export function listingHref(id: string): Href {
  return `/listings/${id}` as Href;
}

export function CreateListingScreen() {
  const router = useRouter();
  const { status, user } = useSession();
  const requireAuth = useRequireAuth();
  const userId = status === "signedIn" ? (user?.id ?? null) : null;
  const [draft, setDraft] = useState<DraftState>({ status: "loading" });

  useEffect(() => {
    if (status === "signedOut") {
      requireAuth({ returnTo: NEW_LISTING_PATH });
    }
  }, [status, requireAuth]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    draftStore.load(userId).then((loaded) => {
      if (!active) return;
      setDraft({ status: "ready", userId, draft: loaded });
      if (loaded) showToast({ message: sellCopy.draftRestored, tone: "info" });
    });
    return () => {
      active = false;
    };
  }, [userId]);

  const onDone = useCallback(
    (id: string) => {
      router.replace(listingHref(id));
    },
    [router],
  );

  if (!userId || draft.status === "loading" || draft.userId !== userId) {
    return <ListingEditorSkeleton title={sellCopy.newTitle} />;
  }

  const restored = draft.draft;
  const defaultCity = user?.city ?? "";

  return (
    <ListingEditorView
      key={userId}
      mode="create"
      userId={userId}
      defaultCity={defaultCity}
      autosave
      initialValues={
        restored ? draftFormValues(restored) : emptyListingForm(defaultCity)
      }
      initialPhotos={() =>
        restored ? draftPhotos(restored, nextPhotoKey) : []
      }
      onDone={onDone}
    />
  );
}
