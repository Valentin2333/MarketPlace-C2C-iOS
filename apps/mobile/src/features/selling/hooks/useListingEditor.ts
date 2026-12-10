import { zodResolver } from "@hookform/resolvers/zod";
import {
  queryKeys,
  useApiClient,
  useCreateListing,
  useUpdateListing,
} from "@marketplace/api-client/query";
import {
  type ListingBody,
  type ListingFormValues,
  listingFormSchema,
  toListingBody,
} from "@marketplace/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type DefaultValues,
  type UseFormReturn,
  useForm,
} from "react-hook-form";
import { haptics } from "@/platform/haptics";
import { useIsOnline } from "@/platform/network";
import { confirm, showToast } from "@/ui";
import { toUploadFile, UPLOAD_FILE_NAME } from "../media/uploadFile";
import { sellCopy } from "../model/copy";
import { buildDraft, isDraftMeaningful } from "../model/draft";
import {
  findRecentDuplicate,
  type ListingFormDraft,
  mapSubmitError,
  mapUploadError,
} from "../model/listingForm";
import { unusedUrls } from "../model/orphans";
import {
  blockingPhoto,
  markPhotoFailed,
  markPhotoUploaded,
  markPhotoUploading,
  newUploadUrls,
  nextPhotoToUpload,
  photosChanged,
  removedOriginalUrls,
  type SellPhoto,
  toImageInputs,
} from "../model/photos";
import { listingImageUrls, recentUserListings } from "./serverImages";
import { draftStore, LAUNCH_ID, orphanStore } from "./stores";
import { type PhotoList, usePhotoList } from "./usePhotoList";

export type EditorPhase =
  | { kind: "idle" }
  | { kind: "preparing" }
  | { kind: "uploading"; current: number; total: number }
  | { kind: "saving" };

export type EditorBanner = {
  message: string;
  tone: "danger" | "warning";
} | null;

export interface ListingEditorOptions {
  mode: "create" | "edit";
  userId: string;
  listingId?: string;
  initialValues: ListingFormDraft;
  initialPhotos: () => SellPhoto[];
  originalUrls?: readonly string[];
  defaultCity?: string;
  autosave?: boolean;
  onDone: (listingId: string) => void;
  onGone?: () => void;
}

export interface ListingEditor {
  form: UseFormReturn<ListingFormValues>;
  photos: PhotoList;
  phase: EditorPhase;
  banner: EditorBanner;
  busy: boolean;
  online: boolean;
  dirty: boolean;
  submit: () => void;
  requestClose: () => Promise<boolean>;
  dismissBanner: () => void;
}

const AUTOSAVE_DELAY_MS = 400;

export function useListingEditor(options: ListingEditorOptions): ListingEditor {
  const {
    mode,
    userId,
    listingId,
    initialValues,
    initialPhotos,
    originalUrls = [],
    defaultCity = "",
    autosave = false,
    onDone,
    onGone,
  } = options;
  const api = useApiClient();
  const createListing = useCreateListing();
  const updateListing = useUpdateListing();
  const online = useIsOnline();
  const photos = usePhotoList(initialPhotos);
  const [phase, setPhase] = useState<EditorPhase>({ kind: "idle" });
  const [banner, setBanner] = useState<EditorBanner>(null);
  const running = useRef(false);
  const closed = useRef(false);
  const ambiguousBody = useRef<ListingBody | null>(null);
  const uncertain = useRef(false);
  const queryClient = useQueryClient();

  const form = useForm<ListingFormValues>({
    resolver: zodResolver(listingFormSchema),
    defaultValues: initialValues as DefaultValues<ListingFormValues>,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const values = form.watch() as ListingFormDraft;
  const dirty =
    mode === "create"
      ? isDraftMeaningful(values, photos.photos, defaultCity)
      : form.formState.isDirty || photosChanged(originalUrls, photos.photos);

  const valuesKey = JSON.stringify(values);
  const autosavePaused = phase.kind === "saving";
  useEffect(() => {
    if (!autosave || autosavePaused || valuesKey.length === 0) return;
    const handle = setTimeout(() => {
      if (closed.current) return;
      const current = form.getValues() as ListingFormDraft;
      if (isDraftMeaningful(current, photos.photos, defaultCity)) {
        draftStore.save(userId, buildDraft(current, photos.photos));
      } else {
        draftStore.clear(userId);
      }
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(handle);
  }, [
    autosave,
    autosavePaused,
    valuesKey,
    photos.photos,
    userId,
    defaultCity,
    form,
  ]);

  const fail = useCallback((message: string, tone: "danger" | "warning") => {
    haptics.notify("error");
    setBanner({ message, tone });
    setPhase({ kind: "idle" });
  }, []);

  const uploadPending = useCallback(async (): Promise<boolean> => {
    let next = nextPhotoToUpload(photos.read());
    while (next) {
      const current = photos.read();
      const index = current.findIndex((photo) => photo.key === next?.key);
      setPhase({
        kind: "uploading",
        current: index + 1,
        total: current.length,
      });
      const key = next.key;
      photos.update((list) => markPhotoUploading(list, key));
      try {
        const file = await toUploadFile(next.uri);
        const { url } = await api.uploads.upload(file, {
          fileName: UPLOAD_FILE_NAME,
        });
        await orphanStore.add(userId, LAUNCH_ID, [url]);
        photos.update((list) => markPhotoUploaded(list, key, url));
      } catch (error) {
        const view = mapUploadError(error);
        const message =
          view.kind === "session" ? sellCopy.uploadFailed : view.message;
        photos.update((list) => markPhotoFailed(list, key, message));
        if (view.kind === "storage_full") fail(view.message, "warning");
        else
          fail(
            mode === "create" ? sellCopy.publishFailed : sellCopy.saveFailed,
            "danger",
          );
        return false;
      }
      next = nextPhotoToUpload(photos.read());
    }
    return true;
  }, [api, fail, mode, photos, userId]);

  const finish = useCallback(
    async (id: string, recovered = false) => {
      closed.current = true;
      ambiguousBody.current = null;
      uncertain.current = false;
      const current = photos.read();
      await orphanStore.remove(userId, newUploadUrls(current));
      if (mode === "create") await draftStore.clear(userId);
      if (mode === "edit") {
        const removed = removedOriginalUrls(originalUrls, current);
        if (removed.length > 0) {
          api.uploads.delete(removed).catch(() => undefined);
        }
      }
      if (recovered) {
        await Promise.all(
          [
            queryKeys.listings.feeds(),
            queryKeys.listings.byUsers(),
            queryKeys.listings.byIdsAll(),
            queryKeys.listings.cities(),
          ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
        );
      }
      haptics.notify("success");
      showToast({
        message:
          mode === "create" ? sellCopy.listingCreated : sellCopy.listingUpdated,
        tone: "success",
      });
      setPhase({ kind: "idle" });
      form.reset(form.getValues());
      onDone(id);
    },
    [api, form, mode, onDone, originalUrls, photos, queryClient, userId],
  );

  const findPublished = useCallback(
    async (body: ListingBody): Promise<string | null | "unknown"> => {
      try {
        const listings = await recentUserListings(api, userId);
        return findRecentDuplicate(listings, body)?.id ?? null;
      } catch {
        return "unknown";
      }
    },
    [api, userId],
  );

  const run = useCallback(
    async (formValues: ListingFormValues) => {
      if (running.current) return;
      if (!online) {
        fail(sellCopy.offlineAction, "warning");
        return;
      }
      running.current = true;
      setBanner(null);
      try {
        if (mode === "create" && ambiguousBody.current) {
          setPhase({ kind: "saving" });
          const found = await findPublished(ambiguousBody.current);
          if (found === "unknown") {
            fail(sellCopy.publishUnconfirmed, "danger");
            return;
          }
          if (found) {
            await finish(found, true);
            return;
          }
          ambiguousBody.current = null;
        }
        if (blockingPhoto(photos.read())?.status === "preparing") {
          setPhase({ kind: "preparing" });
          await photos.waitForPreparation();
        }
        const blocked = blockingPhoto(photos.read());
        if (blocked) {
          fail(blocked.error ?? sellCopy.photoUnreadable, "danger");
          return;
        }
        if (!(await uploadPending())) return;
        setPhase({ kind: "saving" });
        const body = toListingBody(formValues, toImageInputs(photos.read()));
        try {
          if (mode === "create") {
            const created = await createListing.mutateAsync(body);
            await finish(created.id);
          } else if (listingId) {
            await updateListing.mutateAsync({ id: listingId, body });
            await finish(listingId);
          }
        } catch (error) {
          const view = mapSubmitError(error, mode);
          if (view.kind === "ambiguous") uncertain.current = true;
          if (view.kind === "ambiguous" && mode === "create") {
            ambiguousBody.current = body;
            const found = await findPublished(body);
            if (found && found !== "unknown") {
              await finish(found, true);
              return;
            }
            fail(
              found === "unknown"
                ? sellCopy.publishUnconfirmed
                : sellCopy.publishFailed,
              "danger",
            );
            return;
          }
          switch (view.kind) {
            case "field":
              haptics.notify("error");
              setPhase({ kind: "idle" });
              form.setError(view.field, {
                type: "server",
                message: view.message,
              });
              if (view.field !== "categoryId") form.setFocus(view.field);
              return;
            case "gone":
              haptics.notify("error");
              setPhase({ kind: "idle" });
              showToast({ message: view.message, tone: "danger" });
              onGone?.();
              return;
            case "session":
              setPhase({ kind: "idle" });
              return;
            case "ambiguous":
              fail(sellCopy.saveFailed, "danger");
              return;
            default:
              fail(view.message, "danger");
              return;
          }
        }
      } finally {
        running.current = false;
      }
    },
    [
      createListing,
      fail,
      findPublished,
      finish,
      form,
      listingId,
      mode,
      onGone,
      online,
      photos,
      updateListing,
      uploadPending,
    ],
  );

  const submit = useCallback(() => {
    form.handleSubmit(run, () => {
      haptics.notify("error");
    })();
  }, [form, run]);

  const liveUploadUrls = useCallback(async (): Promise<string[]> => {
    if (mode === "edit" && listingId) {
      return listingImageUrls(api, listingId);
    }
    const listings = await recentUserListings(api, userId);
    return listings.flatMap((listing) =>
      listing.images.map((image) => image.url),
    );
  }, [api, listingId, mode, userId]);

  const discardUploads = useCallback(async () => {
    const urls = newUploadUrls(photos.read());
    if (urls.length === 0) return;
    try {
      const stale = uncertain.current
        ? unusedUrls(urls, await liveUploadUrls())
        : urls;
      const live = urls.filter((url) => !stale.includes(url));
      await orphanStore.remove(userId, live);
      if (stale.length === 0) return;
      await api.uploads.delete(stale);
      await orphanStore.remove(userId, stale);
    } catch {
      return;
    }
  }, [api, liveUploadUrls, photos, userId]);

  const requestClose = useCallback(async () => {
    if (phase.kind === "saving") return false;
    if (!dirty) return true;
    const discard = await confirm({
      title: mode === "create" ? sellCopy.discardNew : sellCopy.discardEdit,
      confirmLabel: sellCopy.discard,
      cancelLabel: sellCopy.keepEditing,
      destructive: true,
    });
    if (!discard) return false;
    closed.current = true;
    await discardUploads();
    if (mode === "create") await draftStore.clear(userId);
    return true;
  }, [dirty, discardUploads, mode, phase.kind, userId]);

  const dismissBanner = useCallback(() => setBanner(null), []);

  return useMemo(
    () => ({
      form,
      photos,
      phase,
      banner,
      busy: phase.kind !== "idle",
      online,
      dirty,
      submit,
      requestClose,
      dismissBanner,
    }),
    [
      form,
      photos,
      phase,
      banner,
      online,
      dirty,
      submit,
      requestClose,
      dismissBanner,
    ],
  );
}
