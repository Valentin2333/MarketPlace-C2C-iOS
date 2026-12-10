import { z } from "zod";
import type { KeyValueStorage } from "@/platform/storage";
import type { ListingFormDraft } from "./listingForm";
import { MAX_PHOTOS, type SellPhoto } from "./photos";

export const DRAFT_VERSION = 1;
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const draftSchema = z.object({
  version: z.literal(DRAFT_VERSION),
  savedAt: z.number(),
  values: z.object({
    title: z.string(),
    categoryId: z.number().int().optional(),
    price: z.string(),
    city: z.string(),
    description: z.string(),
  }),
  photos: z
    .array(z.object({ uri: z.string(), remoteUrl: z.string().nullable() }))
    .max(MAX_PHOTOS),
});

export type ListingDraft = z.infer<typeof draftSchema>;

export function draftKey(userId: string): string {
  return `selling.draft.v${DRAFT_VERSION}:${userId}`;
}

function isPersistableUri(uri: string): boolean {
  return !uri.startsWith("blob:") && !uri.startsWith("data:");
}

export function isDraftMeaningful(
  values: ListingFormDraft,
  photos: readonly SellPhoto[],
  defaultCity = "",
): boolean {
  return (
    values.title.trim() !== "" ||
    values.description.trim() !== "" ||
    values.price.trim() !== "" ||
    values.categoryId !== undefined ||
    values.city.trim() !== defaultCity.trim() ||
    photos.length > 0
  );
}

export function buildDraft(
  values: ListingFormDraft,
  photos: readonly SellPhoto[],
  now: number = Date.now(),
): ListingDraft {
  return {
    version: DRAFT_VERSION,
    savedAt: now,
    values: {
      title: values.title,
      ...(values.categoryId === undefined
        ? {}
        : { categoryId: values.categoryId }),
      price: values.price,
      city: values.city,
      description: values.description,
    },
    photos: photos
      .filter(
        (photo) =>
          photo.status !== "unreadable" &&
          (photo.remoteUrl !== null || isPersistableUri(photo.uri)),
      )
      .map((photo) => ({ uri: photo.uri, remoteUrl: photo.remoteUrl })),
  };
}

export function parseDraft(
  raw: string | null,
  now: number = Date.now(),
): ListingDraft | null {
  if (!raw) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = draftSchema.safeParse(json);
  if (!result.success) return null;
  if (now - result.data.savedAt > DRAFT_MAX_AGE_MS) return null;
  return result.data;
}

export function draftFormValues(draft: ListingDraft): ListingFormDraft {
  return {
    title: draft.values.title,
    categoryId: draft.values.categoryId,
    price: draft.values.price,
    city: draft.values.city,
    description: draft.values.description,
  };
}

export function draftPhotos(
  draft: ListingDraft,
  makeKey: () => string,
): SellPhoto[] {
  return draft.photos.map((photo) => ({
    key: makeKey(),
    uri: photo.remoteUrl ?? photo.uri,
    remoteUrl: photo.remoteUrl,
    status: photo.remoteUrl ? "uploaded" : "ready",
    error: null,
    original: false,
  }));
}

export function draftUploadUrls(draft: ListingDraft | null): string[] {
  return (
    draft?.photos.flatMap((photo) =>
      photo.remoteUrl ? [photo.remoteUrl] : [],
    ) ?? []
  );
}

export interface DraftStore {
  load(userId: string): Promise<ListingDraft | null>;
  save(userId: string, draft: ListingDraft): Promise<void>;
  clear(userId: string): Promise<void>;
}

export function createDraftStore(storage: KeyValueStorage): DraftStore {
  return {
    async load(userId) {
      try {
        return parseDraft(await storage.getItem(draftKey(userId)));
      } catch {
        return null;
      }
    },
    async save(userId, draft) {
      try {
        await storage.setItem(draftKey(userId), JSON.stringify(draft));
      } catch {
        return;
      }
    },
    async clear(userId) {
      try {
        await storage.removeItem(draftKey(userId));
      } catch {
        return;
      }
    },
  };
}

export const ORPHAN_KEY = "selling.orphanUploads.v1";

const orphanSchema = z.array(z.string());

export interface OrphanStore {
  list(): Promise<string[]>;
  add(urls: readonly string[]): Promise<void>;
  remove(urls: readonly string[]): Promise<void>;
}

export function createOrphanStore(storage: KeyValueStorage): OrphanStore {
  async function read(): Promise<string[]> {
    try {
      const raw = await storage.getItem(ORPHAN_KEY);
      const parsed = orphanSchema.safeParse(raw ? JSON.parse(raw) : []);
      return parsed.success ? parsed.data : [];
    } catch {
      return [];
    }
  }
  async function write(urls: readonly string[]): Promise<void> {
    try {
      if (urls.length === 0) await storage.removeItem(ORPHAN_KEY);
      else await storage.setItem(ORPHAN_KEY, JSON.stringify(urls));
    } catch {
      return;
    }
  }
  return {
    list: read,
    async add(urls) {
      if (urls.length === 0) return;
      const current = await read();
      await write([...new Set([...current, ...urls])]);
    },
    async remove(urls) {
      if (urls.length === 0) return;
      const drop = new Set(urls);
      await write((await read()).filter((url) => !drop.has(url)));
    },
  };
}

export async function flushOrphans(
  store: OrphanStore,
  keep: readonly string[],
  deleteUploads: (urls: string[]) => Promise<unknown>,
): Promise<string[]> {
  const kept = new Set(keep);
  const stale = (await store.list()).filter((url) => !kept.has(url));
  if (stale.length === 0) return [];
  try {
    await deleteUploads(stale);
    await store.remove(stale);
    return stale;
  } catch {
    return [];
  }
}
