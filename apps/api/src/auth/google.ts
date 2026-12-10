import { OAuth2Client } from "google-auth-library";
import { envList, envString } from "../config/env.js";

let client: OAuth2Client | null = null;

function getClient(): OAuth2Client {
  if (!client) client = new OAuth2Client();
  return client;
}

export function googleAudiences(): string[] {
  const list = envList("GOOGLE_CLIENT_IDS");
  if (list.length > 0) return list;
  const single = envString("GOOGLE_CLIENT_ID");
  return single ? [single] : [];
}

export interface GoogleIdentity {
  googleId: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  picture?: string;
}

export async function verifyGoogleIdToken(
  credential: string,
): Promise<GoogleIdentity> {
  const audience = googleAudiences();
  if (audience.length === 0) {
    throw new Error("GOOGLE_CLIENT_IDS or GOOGLE_CLIENT_ID must be set");
  }
  const ticket = await getClient().verifyIdToken({
    idToken: credential,
    audience,
  });

  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email) {
    throw new Error("Google token is missing required fields");
  }

  return {
    googleId: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified === true,
    name: payload.name,
    picture: payload.picture,
  };
}
