import { describe, expect, it } from "vitest";
import {
  formatAbsoluteDate,
  formatAbsoluteDateTime,
  formatPrice,
  formatRelativeTime,
  formatTime,
  PRICE_ON_REQUEST_TEXT,
  parseIsoDate,
  relativeTimeParts,
} from "../src/index.ts";

const NBSP = / | /g;

function normalize(value: string): string {
  return value.replace(NBSP, " ");
}

describe("formatPrice", () => {
  it("formats euros for the given locale", () => {
    expect(normalize(formatPrice(1234.5, "en-US"))).toBe("€1,234.50");
    expect(normalize(formatPrice(1234.5, "de-DE"))).toBe("1.234,50 €");
    expect(normalize(formatPrice(120, "bg-BG"))).toContain("120,00");
  });

  it("returns the price-on-request text for null", () => {
    expect(formatPrice(null, "en-US")).toBe(PRICE_ON_REQUEST_TEXT);
    expect(formatPrice(undefined, "en-US", "Auf Anfrage")).toBe("Auf Anfrage");
    expect(formatPrice(Number.NaN, "en-US")).toBe(PRICE_ON_REQUEST_TEXT);
  });

  it("falls back to en-US for an invalid locale", () => {
    expect(normalize(formatPrice(5, "not a locale!"))).toBe("€5.00");
  });
});

describe("absolute dates", () => {
  const iso = "2026-12-09T23:30:00.000Z";

  it("formats the date in the given time zone", () => {
    expect(formatAbsoluteDate(iso, "en-GB", { timeZone: "UTC" })).toBe(
      "9 December 2026",
    );
    expect(formatAbsoluteDate(iso, "en-GB", { timeZone: "Europe/Sofia" })).toBe(
      "10 December 2026",
    );
  });

  it("formats date and time", () => {
    expect(
      normalize(formatAbsoluteDateTime(iso, "en-US", { timeZone: "UTC" })),
    ).toBe("Dec 9, 2026, 11:30 PM");
    expect(normalize(formatTime(iso, "en-GB", { timeZone: "UTC" }))).toBe(
      "23:30",
    );
  });

  it("returns an empty string for missing or invalid input", () => {
    expect(formatAbsoluteDate(null, "en-US")).toBe("");
    expect(formatAbsoluteDate("nope", "en-US")).toBe("");
    expect(parseIsoDate(undefined)).toBe(null);
    expect(formatAbsoluteDate(iso, "??", { timeZone: "UTC" })).toBe(
      "December 9, 2026",
    );
  });
});

describe("relative dates", () => {
  const now = new Date("2026-12-09T12:00:00.000Z");

  it.each([
    ["2026-12-09T11:59:58.000Z", "now"],
    ["2026-12-09T11:59:00.000Z", "1 minute ago"],
    ["2026-12-09T09:00:00.000Z", "3 hours ago"],
    ["2026-12-08T12:00:00.000Z", "yesterday"],
    ["2026-11-25T12:00:00.000Z", "2 weeks ago"],
    ["2026-06-09T12:00:00.000Z", "6 months ago"],
    ["2024-12-09T12:00:00.000Z", "2 years ago"],
    ["2026-12-09T12:30:00.000Z", "in 30 minutes"],
  ])("%s is %s", (iso, expected) => {
    expect(formatRelativeTime(iso, "en-US", { now })).toBe(expected);
  });

  it("localizes", () => {
    expect(
      formatRelativeTime("2026-12-08T12:00:00.000Z", "de-DE", { now }),
    ).toBe("gestern");
  });

  it("computes units and returns an empty string for bad input", () => {
    expect(
      relativeTimeParts(new Date("2026-12-09T11:00:00.000Z"), now),
    ).toEqual({ value: -1, unit: "hour" });
    expect(formatRelativeTime("bad", "en-US", { now })).toBe("");
  });
});
