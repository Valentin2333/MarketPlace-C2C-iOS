import {
  formatAbsoluteDate,
  formatPrice,
  parseIsoDate,
} from "@marketplace/shared";
import { deviceLocale } from "@/ui";

const DAY_MS = 24 * 60 * 60 * 1000;

export function priceText(price: number | null): string {
  return formatPrice(price, deviceLocale());
}

export function postedDate(createdAt: string): string {
  return formatAbsoluteDate(createdAt, deviceLocale());
}

export function isNewListing(createdAt: string, now = Date.now()): boolean {
  const created = parseIsoDate(createdAt);
  if (!created) return false;
  const age = now - created.getTime();
  return age >= 0 && age < DAY_MS;
}
