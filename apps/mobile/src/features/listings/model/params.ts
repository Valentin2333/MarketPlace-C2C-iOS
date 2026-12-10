import { isUuid } from "@marketplace/shared";

type RawParam = string | string[] | undefined;

function first(value: RawParam): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function idParam(value: RawParam): string | null {
  const id = first(value);
  return id && isUuid(id) ? id : null;
}

export function indexParam(value: RawParam): number {
  const raw = first(value);
  const index = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(index) && index >= 0 ? index : 0;
}

export function flagParam(value: RawParam): boolean {
  return first(value) === "1";
}
