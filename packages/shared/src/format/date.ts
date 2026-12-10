const FALLBACK_LOCALE = "en-US";

export interface DateFormatOptions {
  timeZone?: string;
}

export interface RelativeTimeOptions {
  now?: Date | number;
}

export function parseIsoDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateTimeFormat(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  try {
    return new Intl.DateTimeFormat(locale, options);
  } catch {
    return new Intl.DateTimeFormat(FALLBACK_LOCALE, options);
  }
}

function formatWith(
  value: string | null | undefined,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const date = parseIsoDate(value);
  if (!date) return "";
  return dateTimeFormat(locale, options).format(date);
}

export function formatAbsoluteDate(
  value: string | null | undefined,
  locale: string,
  options: DateFormatOptions = {},
): string {
  return formatWith(value, locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: options.timeZone,
  });
}

export function formatAbsoluteDateTime(
  value: string | null | undefined,
  locale: string,
  options: DateFormatOptions = {},
): string {
  return formatWith(value, locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: options.timeZone,
  });
}

export function formatTime(
  value: string | null | undefined,
  locale: string,
  options: DateFormatOptions = {},
): string {
  return formatWith(value, locale, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: options.timeZone,
  });
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

type RelativeUnit =
  | "second"
  | "minute"
  | "hour"
  | "day"
  | "week"
  | "month"
  | "year";

export function relativeTimeParts(
  date: Date,
  now: Date,
): { value: number; unit: RelativeUnit } {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < MINUTE) return { value: seconds, unit: "second" };
  if (abs < HOUR)
    return { value: Math.round(seconds / MINUTE), unit: "minute" };
  if (abs < DAY) return { value: Math.round(seconds / HOUR), unit: "hour" };
  if (abs < WEEK) return { value: Math.round(seconds / DAY), unit: "day" };
  if (abs < MONTH) return { value: Math.round(seconds / WEEK), unit: "week" };
  if (abs < YEAR) return { value: Math.round(seconds / MONTH), unit: "month" };
  return { value: Math.round(seconds / YEAR), unit: "year" };
}

function englishRelative(value: number, unit: RelativeUnit): string {
  if (unit === "second" && Math.abs(value) < 10) return "now";
  const count = Math.abs(value);
  const label = count === 1 ? unit : `${unit}s`;
  return value < 0 ? `${count} ${label} ago` : `in ${count} ${label}`;
}

function relativeTimeFormat(locale: string): Intl.RelativeTimeFormat | null {
  if (typeof Intl.RelativeTimeFormat !== "function") return null;
  try {
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  } catch {
    return new Intl.RelativeTimeFormat(FALLBACK_LOCALE, { numeric: "auto" });
  }
}

export function formatRelativeTime(
  value: string | null | undefined,
  locale: string,
  options: RelativeTimeOptions = {},
): string {
  const date = parseIsoDate(value);
  if (!date) return "";
  const now = options.now === undefined ? new Date() : new Date(options.now);
  const { value: amount, unit } = relativeTimeParts(date, now);
  const formatter = relativeTimeFormat(locale);
  if (!formatter) return englishRelative(amount, unit);
  if (unit === "second" && Math.abs(amount) < 10) {
    return formatter.format(0, "second");
  }
  return formatter.format(amount, unit);
}
