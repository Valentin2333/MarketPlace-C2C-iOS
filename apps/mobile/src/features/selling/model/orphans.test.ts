import { createMemoryStorage } from "@/data/testing";
import {
  createOrphanStore,
  flushOrphans,
  ORPHAN_OWNER_KEY,
  orphanKey,
  unusedUrls,
} from "./orphans";

const urls = (entries: { url: string }[]) => entries.map((entry) => entry.url);

describe("orphan uploads", () => {
  it("records each upload with its session and user", async () => {
    const store = createOrphanStore(createMemoryStorage());
    await store.add("u1", "s1", ["a", "b"]);
    await store.add("u1", "s2", ["b", "c"]);
    expect(await store.list("u1")).toEqual([
      { url: "a", sessionId: "s1", userId: "u1" },
      { url: "b", sessionId: "s1", userId: "u1" },
      { url: "c", sessionId: "s2", userId: "u1" },
    ]);
  });

  it("never flushes uploads from the current session", async () => {
    const store = createOrphanStore(createMemoryStorage());
    await store.add("u1", "now", ["fresh"]);
    const usedUrls = jest.fn(async () => []);
    const deleteUploads = jest.fn(async () => undefined);
    expect(
      await flushOrphans({
        store,
        userId: "u1",
        sessionId: "now",
        keep: [],
        usedUrls,
        deleteUploads,
      }),
    ).toEqual([]);
    expect(usedUrls).not.toHaveBeenCalled();
    expect(deleteUploads).not.toHaveBeenCalled();
    expect(urls(await store.list("u1"))).toEqual(["fresh"]);
  });

  it("deletes stale uploads but spares drafts and photos a listing uses", async () => {
    const store = createOrphanStore(createMemoryStorage());
    await store.add("u1", "old", ["a", "b", "c", "live"]);
    const deleteUploads = jest.fn(async () => undefined);
    expect(
      await flushOrphans({
        store,
        userId: "u1",
        sessionId: "now",
        keep: ["b"],
        usedUrls: async () => ["live"],
        deleteUploads,
      }),
    ).toEqual(["a", "c"]);
    expect(deleteUploads).toHaveBeenCalledWith(["a", "c"]);
    expect(urls(await store.list("u1"))).toEqual(["b"]);
  });

  it("skips the flush when the server check can't run", async () => {
    const store = createOrphanStore(createMemoryStorage());
    await store.add("u1", "old", ["a"]);
    const deleteUploads = jest.fn(async () => undefined);
    expect(
      await flushOrphans({
        store,
        userId: "u1",
        sessionId: "now",
        keep: [],
        usedUrls: async () => {
          throw new Error("offline");
        },
        deleteUploads,
      }),
    ).toEqual([]);
    expect(deleteUploads).not.toHaveBeenCalled();
    expect(urls(await store.list("u1"))).toEqual(["a"]);
  });

  it("keeps the list when the delete call fails", async () => {
    const store = createOrphanStore(createMemoryStorage());
    await store.add("u1", "old", ["a"]);
    expect(
      await flushOrphans({
        store,
        userId: "u1",
        sessionId: "now",
        keep: [],
        usedUrls: async () => [],
        deleteUploads: async () => {
          throw new Error("offline");
        },
      }),
    ).toEqual([]);
    expect(urls(await store.list("u1"))).toEqual(["a"]);
  });

  it("keeps lists per user and drops the previous user's list on switch", async () => {
    const storage = createMemoryStorage();
    const store = createOrphanStore(storage);
    await store.add("u1", "s1", ["a"]);
    expect(await storage.getItem(ORPHAN_OWNER_KEY)).toBe("u1");
    expect(urls(await store.list("u2"))).toEqual([]);
    await store.add("u2", "s1", ["b"]);
    expect(await storage.getItem(orphanKey("u1"))).toBeNull();
    expect(urls(await store.list("u2"))).toEqual(["b"]);
  });

  it("filters out URLs the server still uses", () => {
    expect(unusedUrls(["a", "b", "c"], ["b"])).toEqual(["a", "c"]);
  });
});
