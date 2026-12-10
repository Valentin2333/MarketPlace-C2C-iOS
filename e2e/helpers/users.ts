import type { TestInfo } from "@playwright/test";
import pg from "pg";
import { SEED_PASSWORD } from "../fixtures/data.ts";
import type { StackInfo } from "../stack/env.ts";

export interface TempUser {
  id: string;
  email: string;
  name: string;
}

export async function createUser(
  stack: StackInfo,
  label: string,
  testInfo: TestInfo,
): Promise<TempUser> {
  const suffix = `${testInfo.project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `mod-${label}-${suffix}@example.com`;
  const name = `${label[0]?.toUpperCase() ?? ""}${label.slice(1)} ${suffix.slice(-4)}`;
  const client = new pg.Client({ connectionString: stack.databaseUrl });
  await client.connect();
  try {
    const { rows } = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, name, city, role, email_verified)
       VALUES ($1, crypt($2, gen_salt('bf', 8)), $3, 'Sofia', 'user', true)
       RETURNING id`,
      [email, SEED_PASSWORD, name],
    );
    const id = rows[0]?.id;
    if (!id) throw new Error("Could not create a test user");
    return { id, email, name };
  } finally {
    await client.end();
  }
}
