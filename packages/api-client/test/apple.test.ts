import { describe, expect, it } from "vitest";
import { isApiError } from "../src/index.ts";
import { json, me, setupClient, tokenPair } from "./helpers.ts";

const body = {
  identityToken: "apple-identity-token",
  authorizationCode: "apple-code",
  nonce: "raw-nonce",
  fullName: { givenName: "Ana", familyName: null },
};

describe("auth.apple", () => {
  it("posts to /auth/apple and starts a session", async () => {
    const setup = setupClient();
    const pair = tokenPair();
    setup.fake.on("POST", "/auth/apple", json(200, { user: me, ...pair }));

    const result = await setup.api.auth.apple(body);

    expect(result).toEqual({ user: me });
    expect(setup.fake.callsTo("POST", "/auth/apple")[0]?.body).toEqual(body);
    expect(setup.tokenStore.token).toBe(pair.refreshToken);
    expect(setup.api.getAccessToken()).toBe(pair.accessToken);
  });

  it("surfaces API errors without touching the session", async () => {
    const setup = setupClient();
    setup.fake.on(
      "POST",
      "/auth/apple",
      json(403, { error: "Email not verified", code: "EMAIL_NOT_VERIFIED" }),
    );

    const failure = await setup.api.auth.apple(body).catch((e: unknown) => e);

    expect(isApiError(failure) && failure.status).toBe(403);
    expect(isApiError(failure) && failure.code).toBe("EMAIL_NOT_VERIFIED");
    expect(setup.tokenStore.token).toBeNull();
  });
});
