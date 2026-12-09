const FILTERED = "[Filtered]";
const SENSITIVE_KEY = /^(authorization|cookie|password|body|.*token)$/i;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const TOKEN_PARAM = /([?&]token=)[^&#\s]*/gi;

export function scrubText(text: string): string {
  return text.replace(EMAIL, FILTERED).replace(TOKEN_PARAM, `$1${FILTERED}`);
}

export function scrub<T>(value: T): T {
  if (typeof value === "string") return scrubText(value) as T;
  if (Array.isArray(value)) return value.map((item) => scrub(item)) as T;
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      SENSITIVE_KEY.test(key) ? FILTERED : scrub(entry),
    ]),
  ) as T;
}
