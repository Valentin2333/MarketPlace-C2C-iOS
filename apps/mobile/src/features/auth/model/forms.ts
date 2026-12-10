import { isValidationMessageKey, validationMessage } from "@marketplace/shared";

export function fieldMessage(message: string | undefined): string | undefined {
  if (!message) return undefined;
  return isValidationMessageKey(message) ? validationMessage(message) : message;
}
