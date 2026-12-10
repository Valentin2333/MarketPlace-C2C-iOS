import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createPublicKey,
  type JsonWebKey,
  randomBytes,
} from "node:crypto";
import jwt from "jsonwebtoken";
import { envList, envString } from "../config/env.js";

export const APPLE_ISSUER = "https://appleid.apple.com";
const KEYS_URL = `${APPLE_ISSUER}/auth/keys`;
const TOKEN_URL = `${APPLE_ISSUER}/auth/token`;
const REVOKE_URL = `${APPLE_ISSUER}/auth/revoke`;
const KEYS_TTL_MS = 60 * 60 * 1000;
const APPLE_TIMEOUT_MS = 10_000;

export class AppleAuthError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AppleAuthError";
  }
}

interface AppleJwk extends JsonWebKey {
  kid: string;
}

let cachedKeys: { keys: AppleJwk[]; fetchedAt: number } | null = null;

export function clearAppleKeyCache(): void {
  cachedKeys = null;
}

async function appleKeys(forceRefresh: boolean): Promise<AppleJwk[]> {
  if (
    !forceRefresh &&
    cachedKeys &&
    Date.now() - cachedKeys.fetchedAt < KEYS_TTL_MS
  ) {
    return cachedKeys.keys;
  }
  const response = await fetch(KEYS_URL, {
    signal: AbortSignal.timeout(APPLE_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Apple keys returned ${response.status}`);
  }
  const body = (await response.json()) as { keys?: AppleJwk[] };
  cachedKeys = { keys: body.keys ?? [], fetchedAt: Date.now() };
  return cachedKeys.keys;
}

export interface AppleIdentity {
  appleId: string;
  email: string | null;
  emailVerified: boolean;
  clientId: string;
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function verifyAppleIdentityToken(
  identityToken: string,
  rawNonce: string,
): Promise<AppleIdentity> {
  const decoded = jwt.decode(identityToken, { complete: true });
  const kid = decoded?.header.kid;
  if (!kid) throw new AppleAuthError("Apple token has no key id");

  let jwk = (await appleKeys(false)).find((key) => key.kid === kid);
  if (!jwk) jwk = (await appleKeys(true)).find((key) => key.kid === kid);
  if (!jwk) throw new AppleAuthError("Unknown Apple signing key");

  const audiences = envList("APPLE_BUNDLE_IDS");
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(
      identityToken,
      createPublicKey({ key: jwk, format: "jwk" }),
      {
        algorithms: ["RS256"],
        issuer: APPLE_ISSUER,
        audience: audiences as [string, ...string[]],
      },
    ) as jwt.JwtPayload;
  } catch (error) {
    throw new AppleAuthError("Apple token failed verification", {
      cause: error,
    });
  }

  if (payload.nonce !== sha256Hex(rawNonce)) {
    throw new AppleAuthError("Apple token nonce mismatch");
  }
  if (typeof payload.sub !== "string" || payload.sub.length === 0) {
    throw new AppleAuthError("Apple token has no subject");
  }
  const aud = Array.isArray(payload.aud) ? payload.aud[0] : payload.aud;

  return {
    appleId: payload.sub,
    email: typeof payload.email === "string" ? payload.email : null,
    emailVerified:
      payload.email_verified === true || payload.email_verified === "true",
    clientId: aud ?? audiences[0],
  };
}

function privateKey(): string {
  const key = envString("APPLE_PRIVATE_KEY");
  if (!key) throw new Error("APPLE_PRIVATE_KEY is not set");
  return key.replace(/\\n/g, "\n");
}

export function appleClientSecret(clientId: string): string {
  const teamId = envString("APPLE_TEAM_ID");
  const keyId = envString("APPLE_KEY_ID");
  if (!teamId || !keyId) {
    throw new Error("APPLE_TEAM_ID and APPLE_KEY_ID must be set");
  }
  return jwt.sign({}, privateKey(), {
    algorithm: "ES256",
    keyid: keyId,
    issuer: teamId,
    audience: APPLE_ISSUER,
    subject: clientId,
    expiresIn: "5m",
  });
}

async function postForm(
  url: string,
  fields: Record<string, string>,
): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(APPLE_TIMEOUT_MS),
  });
}

export async function exchangeAppleAuthorizationCode(
  code: string,
  clientId: string,
): Promise<string> {
  const response = await postForm(TOKEN_URL, {
    client_id: clientId,
    client_secret: appleClientSecret(clientId),
    code,
    grant_type: "authorization_code",
  });
  if (response.status >= 400 && response.status < 500) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: unknown;
    };
    throw new AppleAuthError(
      `Apple rejected the authorization code (${typeof body.error === "string" ? body.error : response.status})`,
    );
  }
  if (!response.ok) {
    throw new Error(`Apple token endpoint returned ${response.status}`);
  }
  const body = (await response.json()) as { refresh_token?: unknown };
  if (typeof body.refresh_token !== "string") {
    throw new Error("Apple token endpoint returned no refresh token");
  }
  return body.refresh_token;
}

export async function revokeAppleRefreshToken(
  refreshToken: string,
  clientId: string,
): Promise<void> {
  const response = await postForm(REVOKE_URL, {
    client_id: clientId,
    client_secret: appleClientSecret(clientId),
    token: refreshToken,
    token_type_hint: "refresh_token",
  });
  if (!response.ok) {
    throw new Error(`Apple revoke endpoint returned ${response.status}`);
  }
}

function encryptionKey(): Buffer {
  const raw = envString("APPLE_CREDENTIALS_ENC_KEY");
  const key = raw ? Buffer.from(raw, "base64") : Buffer.alloc(0);
  if (key.length !== 32) {
    throw new Error("APPLE_CREDENTIALS_ENC_KEY must be 32 bytes, base64");
  }
  return key;
}

export interface AppleCredential {
  clientId: string;
  refreshToken: string;
}

export function encryptAppleCredential(credential: AppleCredential): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(credential), "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), ciphertext]
    .map((part) => part.toString("base64"))
    .join(".");
}

export function decryptAppleCredential(value: string): AppleCredential {
  const [iv, tag, ciphertext] = value
    .split(".")
    .map((part) => Buffer.from(part, "base64"));
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(plain.toString("utf8")) as AppleCredential;
}
