import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { corsWarnings } from "../src/startupChecks.js";
import { setEnv } from "./helpers.js";

const FRONTEND = "http://localhost:5173";
const PREVIEW_REGEX =
  "^https://marketplace-mobile-[a-z0-9-]+-team\\.vercel\\.app$";

let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
});

function preflight(origin: string) {
  return request(app)
    .options("/listings")
    .set("Origin", origin)
    .set("Access-Control-Request-Method", "POST")
    .set("Access-Control-Request-Headers", "authorization,content-type");
}

describe("CORS allowlist (B1)", () => {
  it("falls back to FRONTEND_ORIGIN when CORS_ORIGINS and the regex are unset", async () => {
    restore = setEnv({
      FRONTEND_ORIGIN: FRONTEND,
      CORS_ORIGINS: undefined,
      CORS_ORIGIN_REGEX: undefined,
    });

    const allowed = await preflight(FRONTEND);
    expect(allowed.status).toBe(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe(FRONTEND);

    const foreign = await preflight("https://evil.example.com");
    expect(foreign.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("allows every exact origin in CORS_ORIGINS and keeps FRONTEND_ORIGIN", async () => {
    restore = setEnv({
      FRONTEND_ORIGIN: FRONTEND,
      CORS_ORIGINS:
        "http://localhost:8081, https://marketplace-mobile.vercel.app",
      CORS_ORIGIN_REGEX: undefined,
    });

    for (const origin of [
      "http://localhost:8081",
      "https://marketplace-mobile.vercel.app",
      FRONTEND,
    ]) {
      const response = await preflight(origin);
      expect(response.headers["access-control-allow-origin"]).toBe(origin);
    }

    const near = await preflight(
      "https://marketplace-mobile.vercel.app.evil.com",
    );
    expect(near.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("allows Vercel preview URLs that match the anchored regex only", async () => {
    restore = setEnv({
      FRONTEND_ORIGIN: FRONTEND,
      CORS_ORIGINS: undefined,
      CORS_ORIGIN_REGEX: PREVIEW_REGEX,
    });

    for (const origin of [
      "https://marketplace-mobile-abc123-team.vercel.app",
      "https://marketplace-mobile-git-feat-x-team.vercel.app",
    ]) {
      const response = await preflight(origin);
      expect(response.headers["access-control-allow-origin"]).toBe(origin);
    }

    for (const origin of [
      "https://marketplace-mobile-abc123-other.vercel.app",
      "https://someone.vercel.app",
      "http://marketplace-mobile-abc123-team.vercel.app",
    ]) {
      const response = await preflight(origin);
      expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    }
  });

  it("anchors the whole alternation, not just its first and last branch", async () => {
    restore = setEnv({
      FRONTEND_ORIGIN: FRONTEND,
      CORS_ORIGINS: undefined,
      CORS_ORIGIN_REGEX: "^https://a\\.x\\.com|https://b\\.x\\.com$",
    });

    for (const origin of ["https://a.x.com", "https://b.x.com"]) {
      const response = await preflight(origin);
      expect(response.headers["access-control-allow-origin"]).toBe(origin);
    }
    for (const origin of [
      "https://a.x.com.evil.com",
      "https://evil.com/https://b.x.com",
    ]) {
      const response = await preflight(origin);
      expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    }
  });

  it("denies every browser origin and warns at startup when nothing is configured", async () => {
    restore = setEnv({
      FRONTEND_ORIGIN: undefined,
      CORS_ORIGINS: undefined,
      CORS_ORIGIN_REGEX: undefined,
    });
    const response = await preflight(FRONTEND);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    expect(corsWarnings()).toHaveLength(1);
    expect(corsWarnings()[0]).toMatch(/No CORS origin is configured/);

    restore();
    restore = setEnv({ FRONTEND_ORIGIN: FRONTEND });
    expect(corsWarnings()).toEqual([]);
  });

  it("ignores a regex that is not anchored", async () => {
    restore = setEnv({
      FRONTEND_ORIGIN: FRONTEND,
      CORS_ORIGINS: undefined,
      CORS_ORIGIN_REGEX: "\\.vercel\\.app",
    });

    const response = await preflight("https://anyone.vercel.app");
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("sends Vary: Origin and exposes the rate-limit headers", async () => {
    restore = setEnv({ FRONTEND_ORIGIN: FRONTEND });

    const response = await request(app).get("/health").set("Origin", FRONTEND);
    expect(response.status).toBe(200);
    expect(response.headers.vary).toMatch(/Origin/);
    expect(response.headers["access-control-allow-origin"]).toBe(FRONTEND);
    const exposed = response.headers["access-control-expose-headers"];
    expect(exposed).toContain("Retry-After");
    expect(exposed).toContain("RateLimit-Reset");
    expect(exposed).toContain("RateLimit-Remaining");

    const foreign = await request(app)
      .get("/health")
      .set("Origin", "https://evil.example.com");
    expect(foreign.headers.vary).toMatch(/Origin/);
    expect(foreign.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("sends no CORS headers to requests without an Origin", async () => {
    const response = await request(app).get("/health");
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
