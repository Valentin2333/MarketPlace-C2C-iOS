import { VALIDATION_RULES } from "@marketplace/shared";
import { z } from "zod";

const EMAIL_TOKEN = /^[0-9a-f]{64}$/i;

function first(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

export function parseEmailToken(value: unknown): string | null {
  const raw = first(value);
  if (typeof raw !== "string") return null;
  const token = raw.trim();
  return EMAIL_TOKEN.test(token) ? token : null;
}

export function parseEmailParam(value: unknown): string | null {
  const raw = first(value);
  if (typeof raw !== "string") return null;
  const email = raw.trim();
  if (email.length > 254) return null;
  return VALIDATION_RULES.email.pattern.test(email) ? email : null;
}

export const checkEmailReasonSchema = z
  .enum(["registered", "unverified", "notSent"])
  .catch("registered");
export type CheckEmailReason = z.infer<typeof checkEmailReasonSchema>;

export function parseCheckEmailReason(value: unknown): CheckEmailReason {
  return checkEmailReasonSchema.parse(first(value));
}
