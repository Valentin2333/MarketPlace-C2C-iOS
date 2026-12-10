export const LOGIN_PATH = "/login";
export const REGISTER_PATH = "/register";
export const DEFAULT_RETURN_TO = "/listings";

const AUTH_PATHS = new Set([
  LOGIN_PATH,
  REGISTER_PATH,
  "/check-email",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
]);

function isAuthRoute(path: string): boolean {
  const bare = (path.split(/[?#]/)[0] ?? path).toLowerCase();
  const trimmed = bare.replace(/\/+$/, "") || "/";
  return AUTH_PATHS.has(trimmed) || /^\/\(auth\)(\/|$)/.test(trimmed);
}

export function parseReturnTo(value: unknown): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== "string") return null;
  const path = raw.trim();
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (path.includes("\\")) return null;
  if ([...path].some((char) => char.charCodeAt(0) < 32)) return null;
  if (/^\/[a-z][a-z0-9+.-]*:/i.test(path)) return null;
  if (isAuthRoute(path)) return null;
  return path;
}

export function returnToOrDefault(value: unknown): string {
  return parseReturnTo(value) ?? DEFAULT_RETURN_TO;
}
