import { z } from "zod";
import type { KeyValueStorage } from "@/platform/storage";

export const ORPHAN_KEY_PREFIX = "selling.orphanUploads.v2";
export const ORPHAN_OWNER_KEY = "selling.orphanUploads.owner";

export function orphanKey(userId: string): string {
  return `${ORPHAN_KEY_PREFIX}:${userId}`;
}

const entrySchema = z.object({
  url: z.string(),
  sessionId: z.string(),
  userId: z.string(),
});

export type OrphanEntry = z.infer<typeof entrySchema>;

const entriesSchema = z.array(entrySchema);

export interface OrphanStore {
  list(userId: string): Promise<OrphanEntry[]>;
  add(
    userId: string,
    sessionId: string,
    urls: readonly string[],
  ): Promise<void>;
  remove(userId: string, urls: readonly string[]): Promise<void>;
  claim(userId: string): Promise<void>;
}

export function createOrphanStore(storage: KeyValueStorage): OrphanStore {
  async function read(userId: string): Promise<OrphanEntry[]> {
    try {
      const raw = await storage.getItem(orphanKey(userId));
      const parsed = entriesSchema.safeParse(raw ? JSON.parse(raw) : []);
      if (!parsed.success) return [];
      return parsed.data.filter((entry) => entry.userId === userId);
    } catch {
      return [];
    }
  }

  async function write(
    userId: string,
    entries: readonly OrphanEntry[],
  ): Promise<void> {
    try {
      if (entries.length === 0) await storage.removeItem(orphanKey(userId));
      else await storage.setItem(orphanKey(userId), JSON.stringify(entries));
    } catch {
      return;
    }
  }

  async function claim(userId: string): Promise<void> {
    try {
      const owner = await storage.getItem(ORPHAN_OWNER_KEY);
      if (owner === userId) return;
      if (owner) await storage.removeItem(orphanKey(owner));
      await storage.setItem(ORPHAN_OWNER_KEY, userId);
    } catch {
      return;
    }
  }

  return {
    list: read,
    claim,
    async add(userId, sessionId, urls) {
      if (urls.length === 0) return;
      await claim(userId);
      const current = await read(userId);
      const known = new Set(current.map((entry) => entry.url));
      const added = [...new Set(urls)]
        .filter((url) => !known.has(url))
        .map((url) => ({ url, sessionId, userId }));
      await write(userId, [...current, ...added]);
    },
    async remove(userId, urls) {
      if (urls.length === 0) return;
      const drop = new Set(urls);
      await write(
        userId,
        (await read(userId)).filter((entry) => !drop.has(entry.url)),
      );
    },
  };
}

export interface FlushOptions {
  store: OrphanStore;
  userId: string;
  sessionId: string;
  keep: readonly string[];
  usedUrls: () => Promise<readonly string[]>;
  deleteUploads: (urls: string[]) => Promise<unknown>;
}

export async function flushOrphans(options: FlushOptions): Promise<string[]> {
  const { store, userId, sessionId, keep, usedUrls, deleteUploads } = options;
  await store.claim(userId);
  const kept = new Set(keep);
  const candidates = (await store.list(userId))
    .filter((entry) => entry.sessionId !== sessionId && !kept.has(entry.url))
    .map((entry) => entry.url);
  if (candidates.length === 0) return [];
  let live: Set<string>;
  try {
    live = new Set(await usedUrls());
  } catch {
    return [];
  }
  const inUse = candidates.filter((url) => live.has(url));
  await store.remove(userId, inUse);
  const stale = candidates.filter((url) => !live.has(url));
  if (stale.length === 0) return [];
  try {
    await deleteUploads(stale);
    await store.remove(userId, stale);
    return stale;
  } catch {
    return [];
  }
}

export function unusedUrls(
  urls: readonly string[],
  live: readonly string[],
): string[] {
  const used = new Set(live);
  return urls.filter((url) => !used.has(url));
}
