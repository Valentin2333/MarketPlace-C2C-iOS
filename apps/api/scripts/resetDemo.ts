import "dotenv/config";
import type { PoolClient } from "pg";
import {
  assertDemoDatabase,
  demoUserPassword,
  isMainModule,
} from "./demoGuard.js";
import { type DemoSeedResult, insertDemoData } from "./seedDemo.js";

const BASE_TABLES = [
  "chat_deletes",
  "user_reports",
  "reports",
  "favorites",
  "messages",
  "listing_images",
  "listings",
  "uploaded_files",
  "password_reset_tokens",
  "email_verification_tokens",
  "refresh_tokens",
  "users",
];

const OPTIONAL_TABLES = ["user_blocks", "message_reports", "apple_credentials"];

export async function truncateAppTables(client: PoolClient): Promise<void> {
  const present = await client.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = current_schema() AND table_name = ANY($1::text[])`,
    [OPTIONAL_TABLES],
  );
  const tables = [...present.rows.map((row) => row.table_name), ...BASE_TABLES];
  await client.query(
    `TRUNCATE TABLE ${tables.join(", ")} RESTART IDENTITY CASCADE`,
  );
}

export async function resetDemo(
  client: PoolClient,
  password: string,
): Promise<DemoSeedResult> {
  await client.query("BEGIN");
  try {
    await truncateAppTables(client);
    const result = await insertDemoData(client, password);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

async function main(): Promise<void> {
  const host = assertDemoDatabase(process.env);
  const password = demoUserPassword(process.env);
  const { pool } = await import("../src/db/pool.js");
  const client = await pool.connect();
  try {
    const result = await resetDemo(client, password);
    console.log(`Reset demo data on ${host}:`, result);
  } finally {
    client.release();
    await pool.end();
  }
}

if (isMainModule(import.meta.url)) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
