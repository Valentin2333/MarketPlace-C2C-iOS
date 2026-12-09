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
  if (valueKind === "timestamp" && Number.isNaN(Date.parse(value))) {
    throw invalidCursor();
  }
  if (valueKind === "number" && !/^-?\d+(\.\d+)?$/.test(value)) {
    throw invalidCursor();
  }
  return { value, id };
}
