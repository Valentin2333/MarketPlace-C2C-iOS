import { copy } from "../copy";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function startOfDay(date: Date): number {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
}

function daysBetween(earlier: Date, later: Date): number {
  return Math.round((startOfDay(later) - startOfDay(earlier)) / DAY);
}

function safeDate(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function dayKey(iso: string): string {
  const date = safeDate(iso);
  if (!date) return "unknown";
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function formatClockTime(iso: string, locale: string): string {
  const date = safeDate(iso);
  if (!date) return "";
  return date.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatInboxTime(
  iso: string,
  now: Date,
  locale: string,
): string {
  const date = safeDate(iso);
  if (!date) return "";
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < MINUTE) return copy.now;
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m`;
  const days = daysBetween(date, now);
  if (days <= 0) return formatClockTime(iso, locale);
  if (days === 1) return copy.yesterday;
  if (days < 7) return date.toLocaleDateString(locale, { weekday: "short" });
  return date.toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

export function formatDayLabel(iso: string, now: Date, locale: string): string {
  const date = safeDate(iso);
  if (!date) return "";
  const days = daysBetween(date, now);
  if (days === 0) return copy.today;
  if (days === 1) return copy.yesterday;
  return date.toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

export function formatPrice(price: number | null, locale: string): string {
  if (price === null) return copy.priceOnRequest;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: Number.isInteger(price) ? 0 : 2,
    }).format(price);
  } catch {
    return `€${price}`;
  }
}

export function previewText(body: string, fromMe: boolean): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return fromMe ? `${copy.youPrefix}${flat}` : flat;
}
