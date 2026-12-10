import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import { resetSchemaChecks } from "../src/db/schema.js";
import { startupWarnings } from "../src/startupChecks.js";
import {
  registerTestUser,
  resetDatabase,
  setEnv,
  type TestUser,
} from "./helpers.js";

const HIDDEN = [
  ["user_blocks", "user_blocks_hidden"],
  ["message_reports", "message_reports_hidden"],
] as const;

let restore: (() => void) | undefined;
let user: TestUser;

beforeEach(async () => {
  await resetDatabase();
  user = await registerTestUser();
  for (const [table, hidden] of HIDDEN) {
    await pool.query(`ALTER TABLE ${table} RENAME TO ${hidden}`);
  }
  resetSchemaChecks();
  restore = setEnv({
    USER_BLOCKING_ENABLED: "true",
    MESSAGE_REPORTS_ENABLED: "true",
  });
});

afterEach(async () => {
  restore?.();
  restore = undefined;
  for (const [table, hidden] of HIDDEN) {
    await pool.query(`ALTER TABLE ${hidden} RENAME TO ${table}`);
  }
  resetSchemaChecks();
});

describe("flags on before migrations 0010 and 0011 (M3)", () => {
  it("serves GET /listings to a signed-in user instead of failing", async () => {
    const response = await request(app)
      .get("/listings")
      .set("Authorization", `Bearer ${user.accessToken}`);
    expect(response.status).toBe(200);
  });

  it("keeps the conversation endpoints working and the gated routes off", async () => {
    const bearer = ["Authorization", `Bearer ${user.accessToken}`] as const;
    expect(
      (
        await request(app)
          .get("/messages/conversations")
          .set(...bearer)
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get("/messages/unread")
          .set(...bearer)
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get("/users/me/blocks")
          .set(...bearer)
      ).status,
    ).toBe(404);

    const config = await request(app).get("/config");
    expect(config.body.features).toMatchObject({
      userBlocking: false,
      messageReports: false,
    });
  });

  it("warns at startup for each flag whose table is missing", async () => {
    const warnings = await startupWarnings();
    expect(warnings.some((w) => w.includes("USER_BLOCKING_ENABLED"))).toBe(
      true,
    );
    expect(warnings.some((w) => w.includes("MESSAGE_REPORTS_ENABLED"))).toBe(
      true,
    );
  });
});
