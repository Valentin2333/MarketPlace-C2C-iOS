import { envList } from "../config/env.js";

const SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITEVERIFY_TIMEOUT_MS = 10_000;

interface SiteverifyResponse {
  success: boolean;
  hostname?: string;
  "error-codes"?: string[];
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string,
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    throw new Error("TURNSTILE_SECRET_KEY is not set");
  }

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token);
  if (remoteIp) body.set("remoteip", remoteIp);

  const response = await fetch(SITEVERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Turnstile siteverify returned ${response.status}`);
  }

  const result = (await response.json()) as SiteverifyResponse;
  if (result.success !== true) return false;

  const allowedHostnames = envList("TURNSTILE_ALLOWED_HOSTNAMES").map((host) =>
    host.toLowerCase(),
  );
  if (allowedHostnames.length === 0) return true;
  return (
    typeof result.hostname === "string" &&
    allowedHostnames.includes(result.hostname.toLowerCase())
  );
}
