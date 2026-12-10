import { randomBytes, createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "../db/pool.js";
import { hasColumn } from "../db/schema.js";
import { envInt } from "../config/env.js";

const REFRESH_TOKEN_BYTES = 48;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type RevokeReason =
  | "rotated"
  | "logout"
  | "password_reset"
  | "account_deleted"
  | "banned"
  | "account_linked";

type Queryable = Pick<PoolClient, "query">;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hasRevokedReason(): Promise<boolean> {
  return hasColumn("refresh_tokens", "revoked_reason");
}

export function rotationGraceSeconds(): number {
  return envInt("REFRESH_ROTATION_GRACE_SECONDS", 10);
}

export async function issueRefreshToken(userId: string): Promise<string> {
  const token = randomBytes(REFRESH_TOKEN_BYTES).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_MS);

  await pool.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt],
  );

  return token;
}

async function consumeWithoutReasonColumn(
  tokenHash: string,
): Promise<string | null> {
  const result = await pool.query<{ user_id: string }>(
    `SELECT user_id FROM refresh_tokens
     WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()`,
    [tokenHash],
  );
  const row = result.rows[0];
  if (!row) return null;
  await pool.query(
    "UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1",
    [tokenHash],
  );
  return row.user_id;
}

export async function consumeRefreshToken(
  token: string,
): Promise<string | null> {
  const tokenHash = hashToken(token);
  if (!(await hasRevokedReason())) {
    return consumeWithoutReasonColumn(tokenHash);
  }

  const result = await pool.query<{ user_id: string }>(
    `UPDATE refresh_tokens
        SET revoked_at = COALESCE(revoked_at, now()),
            revoked_reason = COALESCE(revoked_reason, 'rotated')
      WHERE token_hash = $1
        AND expires_at > now()
        AND (revoked_at IS NULL
             OR (revoked_reason = 'rotated'
                 AND revoked_at > now() - make_interval(secs => $2)))
      RETURNING user_id`,
    [tokenHash, rotationGraceSeconds()],
  );
  return result.rows[0]?.user_id ?? null;
}

export async function revokeRefreshToken(token: string): Promise<void> {
  const tokenHash = hashToken(token);
  if (!(await hasRevokedReason())) {
    await pool.query(
      "UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1",
      [tokenHash],
    );
    return;
  }
  await pool.query(
    `UPDATE refresh_tokens
        SET revoked_at = COALESCE(revoked_at, now()), revoked_reason = 'logout'
      WHERE token_hash = $1`,
    [tokenHash],
  );
}

export async function revokeAllRefreshTokensForUser(
  userId: string,
  reason: RevokeReason | null,
  db: Queryable = pool,
): Promise<void> {
  if (!(await hasRevokedReason())) {
    await db.query(
      "UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL",
      [userId],
    );
    return;
  }
  await db.query(
    `UPDATE refresh_tokens
        SET revoked_at = COALESCE(revoked_at, now()), revoked_reason = $2
      WHERE user_id = $1
        AND (revoked_at IS NULL OR revoked_reason = 'rotated')`,
    [userId, reason],
  );
}
