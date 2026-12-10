import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { pool } from "../src/db/pool.js";
import {
  assertDemoDatabase,
  DemoGuardError,
  demoUserPassword,
} from "../scripts/demoGuard.js";
import { CATEGORIES, seedCategories } from "../scripts/seedCategories.js";
import { DEMO_REVIEW_EMAIL, seedDemo } from "../scripts/seedDemo.js";
import { resetDemo } from "../scripts/resetDemo.js";
import { resetDatabase } from "./helpers.js";

const DEMO_URL = "postgres://u:p@demo-db.example.net:5432/app";
const PASSWORD = "demo-password-1";

describe("demo guard (B10)", () => {
  it("accepts DEMO_MODE=true with an allowlisted host", () => {
    expect(
      assertDemoDatabase({
        DEMO_MODE: "true",
        DATABASE_URL: DEMO_URL,
        DEMO_DATABASE_HOSTS: "localhost, Demo-DB.example.net",
      }),
    ).toBe("demo-db.example.net");
  });

  it.each([
    [{ DATABASE_URL: DEMO_URL, DEMO_DATABASE_HOSTS: "demo-db.example.net" }],
    [
      {
        DEMO_MODE: "false",
        DATABASE_URL: DEMO_URL,
        DEMO_DATABASE_HOSTS: "demo-db.example.net",
      },
    ],
    [{ DEMO_MODE: "true", DATABASE_URL: DEMO_URL }],
    [{ DEMO_MODE: "true", DATABASE_URL: DEMO_URL, DEMO_DATABASE_HOSTS: " , " }],
    [{ DEMO_MODE: "true", DEMO_DATABASE_HOSTS: "demo-db.example.net" }],
    [
      {
        DEMO_MODE: "true",
        DATABASE_URL: "postgres://u:p@prod.example.net/app",
        DEMO_DATABASE_HOSTS: "demo-db.example.net",
      },
    ],
    [
      {
        DEMO_MODE: "true",
        DATABASE_URL: "postgres://u:p@demo-db.example.net.evil.io/app",
        DEMO_DATABASE_HOSTS: "demo-db.example.net",
      },
    ],
    [
      {
        DEMO_MODE: "true",
        DATABASE_URL: "not a url",
        DEMO_DATABASE_HOSTS: "demo-db.example.net",
      },
    ],
    [
      {
        DEMO_MODE: "true",
        DATABASE_URL: `${DEMO_URL}?host=prod.example.net`,
        DEMO_DATABASE_HOSTS: "demo-db.example.net",
      },
    ],
    [
      {
        DEMO_MODE: "true",
        DATABASE_URL: `${DEMO_URL}?sslmode=require&HostAddr=10.0.0.5`,
        DEMO_DATABASE_HOSTS: "demo-db.example.net",
      },
    ],
    [
      {
        DEMO_MODE: "true",
        DATABASE_URL: DEMO_URL,
        DEMO_DATABASE_HOSTS: "demo-db.example.net",
        PGHOST: "prod.example.net",
      },
    ],
    [
      {
        DEMO_MODE: "true",
        DATABASE_URL: DEMO_URL,
        DEMO_DATABASE_HOSTS: "demo-db.example.net",
        PGHOSTADDR: "10.0.0.5",
      },
    ],
  ])("refuses %o", (env) => {
    expect(() => assertDemoDatabase(env)).toThrow(DemoGuardError);
  });

  it("requires a demo password of at least 8 characters", () => {
    expect(() => demoUserPassword({})).toThrow(DemoGuardError);
    expect(() => demoUserPassword({ DEMO_USER_PASSWORD: "short" })).toThrow(
      DemoGuardError,
    );
    expect(demoUserPassword({ DEMO_USER_PASSWORD: PASSWORD })).toBe(PASSWORD);
  });
});

describe("seed scripts (B10)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("seeds categories idempotently", async () => {
    await seedCategories(pool);
    expect(await seedCategories(pool)).toBe(0);
    const slugs = await pool.query<{ slug: string }>(
      "SELECT slug FROM categories",
    );
    const present = new Set(slugs.rows.map((row) => row.slug));
    for (const category of CATEGORIES)
      expect(present.has(category.slug)).toBe(true);
  });

  it("seeds the demo data, refuses to seed twice and resets cleanly", async () => {
    const client = await pool.connect();
    try {
      const result = await seedDemo(client, PASSWORD);
      expect(result).toMatchObject({ users: 5, listings: 40, reports: 1 });
      await expect(seedDemo(client, PASSWORD)).rejects.toThrow(DemoGuardError);

      const login = await request(app)
        .post("/auth/login")
        .send({ email: DEMO_REVIEW_EMAIL, password: PASSWORD });
      expect(login.status).toBe(200);
      const auth = `Bearer ${login.body.accessToken}`;
      const conversations = await request(app)
        .get("/messages/conversations")
        .set("Authorization", auth);
      expect(conversations.body.conversations.length).toBeGreaterThan(0);
      const admins = await pool.query(
        "SELECT 1 FROM users WHERE role = 'admin' AND email_verified",
      );
      expect(admins.rowCount).toBe(1);

      await pool.query(
        "INSERT INTO users (email, password_hash) VALUES ('extra@example.com', 'x')",
      );
      const again = await resetDemo(client, PASSWORD);
      expect(again.listings).toBe(40);
      const users = await pool.query("SELECT 1 FROM users");
      expect(users.rowCount).toBe(5);
    } finally {
      client.release();
    }
  });
});
