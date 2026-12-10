import { createMemoryStorage } from "@/data/testing";
import {
  buildDraft,
  createDraftStore,
  createOrphanStore,
  DRAFT_MAX_AGE_MS,
  draftFormValues,
  draftKey,
  draftPhotos,
  draftUploadUrls,
  flushOrphans,
  isDraftMeaningful,
  parseDraft,
} from "./draft";
import { emptyListingForm } from "./listingForm";
import type { SellPhoto } from "./photos";

const values = {
  title: "Desk lamp",
  categoryId: 4,
  price: "12.50",
  city: "Sofia",
  description: "Warm light",
};

function photo(overrides: Partial<SellPhoto>): SellPhoto {
  return {
    key: "k",
    uri: "file:///a.jpg",
    remoteUrl: null,
    status: "ready",
    error: null,
    original: false,
    ...overrides,
  };
}

let seed = 0;
const makeKey = () => {
  seed += 1;
  return `p${seed}`;
};

describe("draft serialization", () => {
  it("round-trips values and photos that survive a restart", () => {
    const now = 1_000_000;
    const draft = buildDraft(
      values,
      [
        photo({ uri: "file:///local.jpg" }),
        photo({ uri: "blob:http://x/1" }),
        photo({ uri: "data:image/jpeg;base64,AAA" }),
        photo({ uri: "file:///bad.jpg", status: "unreadable" }),
        photo({
          uri: "blob:http://x/2",
          remoteUrl: "https://cdn/up.jpg",
          status: "uploaded",
        }),
      ],
      now,
    );
    const restored = parseDraft(JSON.stringify(draft), now + 1000);
    expect(restored).not.toBeNull();
    if (!restored) return;
    expect(draftFormValues(restored)).toEqual(values);
    const photos = draftPhotos(restored, makeKey);
    expect(photos.map((p) => [p.uri, p.status])).toEqual([
      ["file:///local.jpg", "ready"],
      ["https://cdn/up.jpg", "uploaded"],
    ]);
    expect(draftUploadUrls(restored)).toEqual(["https://cdn/up.jpg"]);
  });

  it("keeps an unset category out of the stored values", () => {
    const draft = buildDraft(emptyListingForm("Sofia"), [], 1);
    expect("categoryId" in draft.values).toBe(false);
    expect(draftFormValues(draft).categoryId).toBeUndefined();
  });

  it("rejects corrupt, foreign and expired drafts", () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("{not json")).toBeNull();
    expect(parseDraft(JSON.stringify({ version: 9 }))).toBeNull();
    const old = buildDraft(values, [], 0);
    expect(parseDraft(JSON.stringify(old), DRAFT_MAX_AGE_MS + 1)).toBeNull();
  });

  it("only treats real input as a draft", () => {
    expect(isDraftMeaningful(emptyListingForm("Sofia"), [], "Sofia")).toBe(
      false,
    );
    expect(
      isDraftMeaningful(
        { ...emptyListingForm("Sofia"), title: "x" },
        [],
        "Sofia",
      ),
    ).toBe(true);
    expect(isDraftMeaningful(emptyListingForm("Varna"), [], "Sofia")).toBe(
      true,
    );
    expect(isDraftMeaningful(emptyListingForm(), [photo({})])).toBe(true);
  });
});

describe("draft store", () => {
  it("saves per user, loads and clears", async () => {
    const storage = createMemoryStorage();
    const store = createDraftStore(storage);
    const draft = buildDraft(values, [], Date.now());
    await store.save("u1", draft);
    expect(storage.values.has(draftKey("u1"))).toBe(true);
    expect(await store.load("u2")).toBeNull();
    expect(await store.load("u1")).toEqual(draft);
    await store.clear("u1");
    expect(await store.load("u1")).toBeNull();
  });
});

describe("orphan uploads", () => {
  it("deletes stale uploads but keeps the ones a draft still uses", async () => {
    const storage = createMemoryStorage();
    const orphans = createOrphanStore(storage);
    await orphans.add(["a", "b"]);
    await orphans.add(["b", "c"]);
    expect(await orphans.list()).toEqual(["a", "b", "c"]);

    const deleteUploads = jest.fn(async () => undefined);
    expect(await flushOrphans(orphans, ["b"], deleteUploads)).toEqual([
      "a",
      "c",
    ]);
    expect(deleteUploads).toHaveBeenCalledWith(["a", "c"]);
    expect(await orphans.list()).toEqual(["b"]);
  });

  it("keeps the list when the cleanup call fails", async () => {
    const orphans = createOrphanStore(createMemoryStorage());
    await orphans.add(["a"]);
    const failing = jest.fn(async () => {
      throw new Error("offline");
    });
    expect(await flushOrphans(orphans, [], failing)).toEqual([]);
    expect(await orphans.list()).toEqual(["a"]);
  });
});
