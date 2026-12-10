import {
  addPickedPhotos,
  blockingPhoto,
  existingPhotos,
  fitWithin,
  imageTypeOf,
  MAX_PHOTOS,
  markPhotoFailed,
  markPhotoReady,
  markPhotoUploaded,
  movePhoto,
  newUploadUrls,
  nextPhotoToUpload,
  photosChanged,
  removedOriginalUrls,
  removePhoto,
  type SellPhoto,
  setCoverPhoto,
  toImageInputs,
  UNSUPPORTED_TYPE_MESSAGE,
  validatePickedImage,
} from "./photos";

let seed = 0;
const key = () => {
  seed += 1;
  return `k${seed}`;
};

beforeEach(() => {
  seed = 0;
});

function photo(overrides: Partial<SellPhoto> = {}): SellPhoto {
  return {
    key: key(),
    uri: "file:///a.jpg",
    remoteUrl: null,
    status: "ready",
    error: null,
    original: false,
    ...overrides,
  };
}

const MB = 1024 * 1024;

describe("validatePickedImage", () => {
  it("accepts the server's image types, including HEIC aliases", () => {
    for (const mimeType of [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/heic",
      "image/heif",
      "image/gif",
    ]) {
      expect(validatePickedImage({ uri: "x", mimeType })).toBeNull();
    }
  });

  it("rejects non-images and unsupported image types", () => {
    expect(validatePickedImage({ uri: "x", mimeType: "application/pdf" })).toBe(
      "Only image files are allowed.",
    );
    expect(validatePickedImage({ uri: "x", mimeType: "image/tiff" })).toBe(
      UNSUPPORTED_TYPE_MESSAGE,
    );
  });

  it("falls back to the file extension when there is no MIME type", () => {
    expect(imageTypeOf({ uri: "file:///IMG_1.HEIC" })).toBe("image/heic");
    expect(imageTypeOf({ uri: "x", fileName: "photo.jpeg" })).toBe(
      "image/jpeg",
    );
    expect(validatePickedImage({ uri: "file:///notes.txt" })).toBe(
      "Only image files are allowed.",
    );
  });

  it("enforces the 15 MB upload limit", () => {
    expect(
      validatePickedImage({
        uri: "x",
        mimeType: "image/png",
        fileSize: 15 * MB,
      }),
    ).toBeNull();
    expect(
      validatePickedImage({
        uri: "x",
        mimeType: "image/png",
        fileSize: 15 * MB + 1,
      }),
    ).toBe("Each image must be smaller than 15 MB.");
  });
});

describe("addPickedPhotos", () => {
  it("adds valid images as preparing and reports rejections and overflow", () => {
    const current = [photo(), photo(), photo(), photo()];
    const result = addPickedPhotos(
      current,
      [
        { uri: "a", mimeType: "image/jpeg" },
        { uri: "b", mimeType: "text/plain" },
        { uri: "c", mimeType: "image/png" },
      ],
      key,
    );
    expect(result.photos).toHaveLength(MAX_PHOTOS);
    expect(result.added.map((entry) => entry.image.uri)).toEqual(["a"]);
    expect(result.added[0]?.photo.status).toBe("preparing");
    expect(result.rejected.map((entry) => entry.image.uri)).toEqual(["b"]);
    expect(result.overflow).toBe(1);
  });
});

describe("ordering", () => {
  it("moves, sets the cover and removes", () => {
    const [a, b, c] = [photo(), photo(), photo()] as [
      SellPhoto,
      SellPhoto,
      SellPhoto,
    ];
    const list = [a, b, c];
    expect(movePhoto(list, 0, 2).map((p) => p.key)).toEqual([
      b.key,
      c.key,
      a.key,
    ]);
    expect(movePhoto(list, 0, 5)).toEqual(list);
    expect(setCoverPhoto(list, c.key)[0]?.key).toBe(c.key);
    expect(setCoverPhoto(list, a.key)).toEqual(list);
    expect(removePhoto(list, b.key).map((p) => p.key)).toEqual([a.key, c.key]);
  });

  it("re-indexes positions for the API with the cover first", () => {
    const list = [
      photo({ remoteUrl: "https://cdn/2.jpg", status: "uploaded" }),
      photo({ remoteUrl: "https://cdn/1.jpg", status: "uploaded" }),
    ];
    expect(toImageInputs(list)).toEqual([
      { url: "https://cdn/2.jpg", position: 0 },
      { url: "https://cdn/1.jpg", position: 1 },
    ]);
  });
});

describe("upload state", () => {
  it("walks photos in order and skips uploaded ones", () => {
    const first = photo({ remoteUrl: "https://cdn/1.jpg", status: "uploaded" });
    const second = photo();
    const third = photo({ status: "failed", error: "Upload failed. Retry" });
    const list = [first, second, third];
    expect(nextPhotoToUpload(list)?.key).toBe(second.key);
    const afterSecond = markPhotoUploaded(
      list,
      second.key,
      "https://cdn/2.jpg",
    );
    expect(nextPhotoToUpload(afterSecond)?.key).toBe(third.key);
    const done = markPhotoUploaded(afterSecond, third.key, "https://cdn/3.jpg");
    expect(nextPhotoToUpload(done)).toBeNull();
    expect(done[2]?.error).toBeNull();
  });

  it("blocks publishing on preparing or unreadable photos", () => {
    const preparing = photo({ status: "preparing" });
    expect(blockingPhoto([photo(), preparing])?.key).toBe(preparing.key);
    const ready = markPhotoReady([preparing], preparing.key, "file:///b.jpg");
    expect(blockingPhoto(ready)).toBeNull();
    expect(ready[0]?.uri).toBe("file:///b.jpg");
    const failed = markPhotoFailed(ready, preparing.key, "nope");
    expect(failed[0]).toMatchObject({ status: "failed", error: "nope" });
  });
});

describe("edit bookkeeping", () => {
  it("tracks new uploads, removed originals and changes", () => {
    const originals = existingPhotos(
      [
        { url: "https://cdn/b.jpg", position: 1 },
        { url: "https://cdn/a.jpg", position: 0 },
      ],
      key,
    );
    const originalUrls = originals.map((p) => p.uri);
    expect(originalUrls).toEqual(["https://cdn/a.jpg", "https://cdn/b.jpg"]);
    expect(photosChanged(originalUrls, originals)).toBe(false);

    const added = photo({
      remoteUrl: "https://cdn/new.jpg",
      status: "uploaded",
    });
    const [keep] = originals;
    const next = keep ? [keep, added] : [added];
    expect(newUploadUrls(next)).toEqual(["https://cdn/new.jpg"]);
    expect(removedOriginalUrls(originalUrls, next)).toEqual([
      "https://cdn/b.jpg",
    ]);
    expect(photosChanged(originalUrls, next)).toBe(true);
    expect(photosChanged(originalUrls, [...originals].reverse())).toBe(true);
  });
});

describe("fitWithin", () => {
  it("scales the longest edge down to the limit and keeps small images", () => {
    expect(fitWithin(4032, 3024, 1280)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3024, 4032, 1280)).toEqual({ width: 960, height: 1280 });
    expect(fitWithin(800, 600, 1280)).toBeNull();
    expect(fitWithin(0, 600, 1280)).toBeNull();
  });
});
