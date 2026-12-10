import {
  type AccessTokenClaims,
  accessTokenClaimsSchema,
} from "@marketplace/shared";

const BASE64URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function decodeBase64Url(input: string): string | null {
  const normalized = input
    .replace(/=+$/, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  if (!/^[A-Za-z0-9_-]*$/.test(normalized) || normalized.length % 4 === 1) {
    return null;
  }
  let buffer = 0;
  let bits = 0;
  let percentEncoded = "";
  for (const char of normalized) {
    buffer = ((buffer << 6) | BASE64URL_ALPHABET.indexOf(char)) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      const byte = (buffer >> bits) & 0xff;
      percentEncoded += `%${byte.toString(16).padStart(2, "0")}`;
    }
  }
  try {
    return decodeURIComponent(percentEncoded);
  } catch {
    return null;
  }
}

export function decodeJwtPayload(token: string): unknown {
  const parts = token.split(".");
  const payload = parts[1];
  if (parts.length !== 3 || payload === undefined) return null;
  const json = decodeBase64Url(payload);
  if (json === null) return null;
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

export function readAccessTokenClaims(token: string): AccessTokenClaims | null {
  const result = accessTokenClaimsSchema.safeParse(decodeJwtPayload(token));
  return result.success ? result.data : null;
}

export function accessTokenExpiresAt(
  claims: AccessTokenClaims | null,
  receivedAt: number,
): number | null {
  if (!claims || claims.exp === undefined) return null;
  if (claims.iat !== undefined && claims.exp >= claims.iat) {
    return receivedAt + (claims.exp - claims.iat) * 1000;
  }
  return claims.exp * 1000;
}
