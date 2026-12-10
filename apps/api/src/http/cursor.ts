import { HttpError, isUuid } from "./errors.js";

export interface CursorKey {
  value: string | null;
  id: string;
}

interface CursorPayload {
  v: 1;
  sort: string;
  k: [string | null, string];
}

export function encodeCursor(sort: string, key: CursorKey): string {
  const payload: CursorPayload = { v: 1, sort, k: [key.value, key.id] };
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

const ISO_TIMESTAMP =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(Z|[+-](\d{2}):(\d{2}))$/;

export function isRoundTripTimestamp(value: string): boolean {
  const match = ISO_TIMESTAMP.exec(value);
  if (!match) return false;
  const [year, month, day, hour, minute, second] = match
    .slice(1, 7)
    .map(Number);
  if (match[8] !== undefined) {
    const offsetHours = Number(match[8]);
    const offsetMinutes = Number(match[9]);
    if (offsetHours > 14 || offsetMinutes > 59) return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  return (
    year >= 1 &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second
  );
}

function invalidCursor(cause?: unknown): HttpError {
  return new HttpError(400, "Invalid cursor", { cause });
}

export function decodeCursor(
  raw: string,
  sort: string,
  valueKind: "timestamp" | "number",
): CursorKey {
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch (error) {
    throw invalidCursor(error);
  }

  if (typeof payload !== "object" || payload === null) throw invalidCursor();
  const { v, sort: cursorSort, k } = payload as Partial<CursorPayload>;
  if (v !== 1 || cursorSort !== sort || !Array.isArray(k) || k.length !== 2) {
    throw invalidCursor();
  }

  const [value, id] = k;
  if (!isUuid(id)) throw invalidCursor();

  if (value === null) {
    if (valueKind === "timestamp") throw invalidCursor();
    return { value: null, id };
  }
  if (typeof value !== "string") throw invalidCursor();
  if (valueKind === "timestamp" && !isRoundTripTimestamp(value)) {
    throw invalidCursor();
  }
  if (valueKind === "number" && !/^-?\d+(\.\d+)?$/.test(value)) {
    throw invalidCursor();
  }
  return { value, id };
}
