import { pool } from "./pool.js";
import { hasColumn } from "./schema.js";
import type { User } from "./users.js";

export function appleSchemaReady(): Promise<boolean> {
  return hasColumn("users", "apple_id");
}

export async function findUserByAppleId(appleId: string): Promise<User | null> {
  const result = await pool.query<User>(
    "SELECT * FROM users WHERE apple_id = $1",
    [appleId],
  );
  return result.rows[0] ?? null;
}

export async function linkAppleId(
  userId: string,
  appleId: string,
): Promise<User> {
  const result = await pool.query<User>(
    "UPDATE users SET apple_id = $1 WHERE id = $2 RETURNING *",
    [appleId, userId],
  );
  return result.rows[0];
}

export async function createAppleUser(params: {
  email: string;
  appleId: string;
  name: string | null;
}): Promise<User> {
  const result = await pool.query<User>(
    `INSERT INTO users (email, apple_id, name, email_verified)
     VALUES ($1, $2, $3, true)
     RETURNING *`,
    [params.email, params.appleId, params.name],
  );
  return result.rows[0];
}

export async function saveAppleCredential(
  userId: string,
  ciphertext: string,
): Promise<void> {
  await pool.query(
    `INSERT INTO apple_credentials (user_id, refresh_token_ciphertext)
     VALUES ($1, $2)
     ON CONFLICT (user_id)
     DO UPDATE SET refresh_token_ciphertext = EXCLUDED.refresh_token_ciphertext,
                   updated_at = now()`,
    [userId, ciphertext],
  );
}

export async function findAppleCredential(
  userId: string,
): Promise<string | null> {
  const result = await pool.query<{ refresh_token_ciphertext: string }>(
    "SELECT refresh_token_ciphertext FROM apple_credentials WHERE user_id = $1",
    [userId],
  );
  return result.rows[0]?.refresh_token_ciphertext ?? null;
}
