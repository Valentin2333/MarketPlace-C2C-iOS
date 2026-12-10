import { isUuid } from "@marketplace/shared";
import { z } from "zod";
import type { ModerationTab, UserScope } from "./routes";

function first(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

export function routeId(value: unknown): string | null {
  const id = first(value);
  return isUuid(id) ? id : null;
}

const tabSchema = z.enum(["reports", "users", "messages"]);
const scopeSchema = z.enum(["all", "reported", "banned"]);

export function parseModerationTab(value: unknown): ModerationTab {
  const parsed = tabSchema.safeParse(first(value));
  return parsed.success ? parsed.data : "reports";
}

export function parseUserScope(value: unknown): UserScope {
  const parsed = scopeSchema.safeParse(first(value));
  return parsed.success ? parsed.data : "all";
}
