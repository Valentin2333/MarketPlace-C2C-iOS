import { composite, contrastRatio, parseColor } from "./contrast";
import { type ColorScheme, colors, contrastPairs } from "./tokens";

const schemes: readonly ColorScheme[] = ["light", "dark"];

describe("contrast math", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#38bdf8", "#080c12")).toBeCloseTo(9.15, 1);
    expect(contrastRatio("#0284c7", "#f4f8fb")).toBeCloseTo(3.84, 1);
  });

  it("composites translucent colours over their backdrop", () => {
    const mixed = composite(parseColor("rgba(0, 0, 0, 0.5)"), {
      r: 255,
      g: 255,
      b: 255,
      a: 1,
    });
    expect(mixed.r).toBeCloseTo(127.5, 1);
    expect(mixed.a).toBe(1);
  });

  it("rejects colours it cannot parse", () => {
    expect(() => parseColor("tomato")).toThrow("Unsupported color");
  });
});

describe.each(schemes)("%s palette", (scheme) => {
  const palette = colors[scheme];

  it.each(
    contrastPairs.map((pair) => [
      `${pair.foreground} on ${pair.background}`,
      pair,
    ]),
  )("%s meets WCAG AA", (_name, pair) => {
    const ratio = contrastRatio(
      palette[pair.foreground],
      palette[pair.background],
      palette.bg,
    );
    expect(ratio).toBeGreaterThanOrEqual(pair.min);
  });

  it("checks every text role against every opaque background", () => {
    const covered = new Set(
      contrastPairs.map((pair) => `${pair.foreground}/${pair.background}`),
    );
    for (const fg of ["label", "labelSecondary", "labelTertiary", "tint"]) {
      for (const bg of ["bg", "surface", "elevated"]) {
        expect(covered.has(`${fg}/${bg}`)).toBe(true);
      }
    }
  });
});
