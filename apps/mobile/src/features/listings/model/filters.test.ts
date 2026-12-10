import {
  activeFilters,
  emptyPanel,
  isMinAboveMax,
  parsePrice,
  readBrowseParams,
  toBrowseParams,
  withoutFilter,
} from "./filters";

const categories = [
  { id: 3, name: "Bikes", slug: "bikes" },
  { id: 7, name: "Books", slug: "books" },
];

describe("browse params", () => {
  it("reads valid params and ignores malformed ones", () => {
    expect(
      readBrowseParams({
        q: " bike ",
        category: "3",
        city: "Sofia",
        min: "10,5",
        max: "abc",
        sort: "price_desc",
      }),
    ).toEqual({
      q: "bike",
      category: 3,
      city: "Sofia",
      min: 10.5,
      max: null,
      sort: "price_desc",
    });
    expect(readBrowseParams({ category: "x", sort: "cheapest" })).toEqual({
      q: "",
      ...emptyPanel,
    });
  });

  it("writes only the params that differ from the defaults", () => {
    expect(toBrowseParams({ q: "", ...emptyPanel })).toEqual({
      q: undefined,
      category: undefined,
      city: undefined,
      min: undefined,
      max: undefined,
      sort: undefined,
    });
    expect(
      toBrowseParams({ ...emptyPanel, q: "lamp", category: 7, min: 5 }),
    ).toMatchObject({ q: "lamp", category: "7", min: "5" });
  });
});

describe("price input", () => {
  it("accepts a comma as the decimal separator", () => {
    expect(parsePrice("1 200,50")).toBe(1200.5);
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("-4")).toBeNull();
  });

  it("flags a minimum above the maximum", () => {
    expect(isMinAboveMax({ min: 10, max: 5 })).toBe(true);
    expect(isMinAboveMax({ min: 5, max: null })).toBe(false);
  });
});

describe("active filters", () => {
  it("labels each active filter and removes them one by one", () => {
    const panel = {
      ...emptyPanel,
      category: 3,
      city: "Varna",
      min: 10,
      sort: "oldest" as const,
    };
    const active = activeFilters(panel, categories, "en-US");
    expect(active.map((filter) => filter.label)).toEqual([
      "Bikes",
      "Varna",
      "From €10.00",
      "Oldest",
    ]);
    expect(withoutFilter(panel, "price")).toMatchObject({
      min: null,
      max: null,
    });
    expect(activeFilters(emptyPanel, categories, "en-US")).toEqual([]);
  });
});
