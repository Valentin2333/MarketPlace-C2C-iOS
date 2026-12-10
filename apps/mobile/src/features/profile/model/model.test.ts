import { createMemoryStorage } from "@/data/testing";
import { setAppearance } from "@/theme";
import {
  APPEARANCE_KEY,
  appearanceStore,
  parseAppearance,
  restoreAppearance,
  saveAppearance,
} from "./appearance";
import { avatarExtension, avatarFileName, avatarProblem } from "./avatar";
import { citySuggestions, deleteConfirmed } from "./forms";

jest.mock("@/theme", () => ({
  ...jest.requireActual("@/theme"),
  setAppearance: jest.fn(),
}));

describe("appearance", () => {
  beforeEach(() => appearanceStore.apply("system"));

  it("parses stored values and falls back to system", () => {
    expect(parseAppearance("dark")).toBe("dark");
    expect(parseAppearance("blue")).toBe("system");
    expect(parseAppearance(null)).toBe("system");
  });

  it("saves, applies and restores the choice", async () => {
    const storage = createMemoryStorage({});
    const listener = jest.fn();
    const unsubscribe = appearanceStore.subscribe(listener);

    await saveAppearance(storage, "dark");
    expect(storage.values.get(APPEARANCE_KEY)).toBe("dark");
    expect(setAppearance).toHaveBeenLastCalledWith("dark");
    expect(listener).toHaveBeenLastCalledWith("dark");

    appearanceStore.apply("system");
    await expect(restoreAppearance(storage)).resolves.toBe("dark");
    expect(appearanceStore.get()).toBe("dark");

    await saveAppearance(storage, "system");
    expect(storage.values.has(APPEARANCE_KEY)).toBe(false);
    unsubscribe();
  });
});

describe("avatar files", () => {
  it("takes the extension from the actual type", () => {
    expect(avatarFileName("image/png")).toBe("avatar.png");
    expect(avatarFileName("image/webp")).toBe("avatar.webp");
    expect(avatarFileName("image/jpeg")).toBe("avatar.jpg");
    expect(avatarExtension("text/plain")).toBeNull();
  });

  it("rejects unsupported types and files over the avatar limit", () => {
    expect(avatarProblem({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(avatarProblem({ type: "image/jpeg", size: null })).toBeNull();
    expect(avatarProblem({ type: "image/gif", size: 1000 })).toBe(
      "unsupportedType",
    );
    expect(avatarProblem({ type: "image/png", size: 6 * 1024 * 1024 })).toBe(
      "tooLarge",
    );
  });
});

describe("profile helpers", () => {
  it("suggests matching cities without repeating the exact value", () => {
    const cities = ["Sofia", "Sozopol", "Plovdiv", "Sliven"];
    expect(citySuggestions(cities, "so")).toEqual(["Sofia", "Sozopol"]);
    expect(citySuggestions(cities, "Sofia")).toEqual([]);
    expect(citySuggestions(cities, " ")).toEqual([]);
    expect(citySuggestions(undefined, "so")).toEqual([]);
  });

  it("requires the exact confirm word to delete", () => {
    expect(deleteConfirmed("DELETE")).toBe(true);
    expect(deleteConfirmed(" DELETE ")).toBe(true);
    expect(deleteConfirmed("delete")).toBe(false);
  });
});
