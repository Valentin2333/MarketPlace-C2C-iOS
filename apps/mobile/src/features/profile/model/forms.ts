import { isValidationMessageKey, validationMessage } from "@marketplace/shared";
import { profileCopy } from "./copy";

const MAX_SUGGESTIONS = 5;

export function fieldMessage(message: string | undefined): string | undefined {
  if (!message) return undefined;
  return isValidationMessageKey(message) ? validationMessage(message) : message;
}

export function citySuggestions(
  cities: readonly string[] | undefined,
  query: string,
): string[] {
  const needle = query.trim().toLocaleLowerCase();
  if (!cities || needle === "") return [];
  return cities
    .filter((city) => {
      const lower = city.toLocaleLowerCase();
      return lower.startsWith(needle) && lower !== needle;
    })
    .slice(0, MAX_SUGGESTIONS);
}

export function deleteConfirmed(value: string): boolean {
  return value.trim() === profileCopy.deleteConfirmWord;
}
