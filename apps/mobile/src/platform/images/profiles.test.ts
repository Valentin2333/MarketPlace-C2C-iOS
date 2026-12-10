import { exceedsProfile, fitWithin, IMAGE_PROFILES } from "./profiles";

describe("image profiles", () => {
  it("matches the web listing and avatar compression settings", () => {
    expect(IMAGE_PROFILES.listing).toMatchObject({
      maxDimension: 1280,
      quality: 0.72,
    });
    expect(IMAGE_PROFILES.avatar).toMatchObject({
      maxDimension: 1024,
      quality: 0.8,
    });
  });

  it("scales the longest edge down to the limit and keeps small images", () => {
    expect(fitWithin(4032, 3024, 1280)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3024, 4032, 1024)).toEqual({ width: 768, height: 1024 });
    expect(fitWithin(800, 600, 1280)).toBeNull();
    expect(fitWithin(0, 600, 1280)).toBeNull();
  });

  it("checks the output size against the profile limit", () => {
    const limit = IMAGE_PROFILES.listing.maxBytes;
    expect(exceedsProfile(limit, IMAGE_PROFILES.listing)).toBe(false);
    expect(exceedsProfile(limit + 1, IMAGE_PROFILES.listing)).toBe(true);
    expect(exceedsProfile(null, IMAGE_PROFILES.avatar)).toBe(false);
  });
});
