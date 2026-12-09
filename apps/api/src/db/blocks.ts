import { pool } from "./pool.js";

export interface BlockedUserRow {
  id: string;
  name: string | null;
  avatarUrl: string | null;
  blockedAt: Date;
}

export function blockedPairSql(userParam: string, otherExpr: string): string {
  return `EXISTS (
    SELECT 1 FROM user_blocks ub
    WHERE (ub.blocker_id = ${userParam} AND ub.blocked_id = ${otherExpr})
       OR (ub.blocker_id = ${otherExpr} AND ub.blocked_id = ${userParam})
  )`;
}

export async function blockUser(
  blockerId: string,
  blockedId: string,
): Promise<void> {
  await pool.query(
    `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2)
     ON CONFLICT (blocker_id, blocked_id) DO NOTHING`,
    [blockerId, blockedId],
  );
}

export async function unblockUser(
  blockerId: string,
  blockedId: string,
): Promise<void> {
  await pool.query(
    "DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_id = $2",
    [blockerId, blockedId],
  );
}

export async function listBlockedUsers(
  blockerId: string,
): Promise<BlockedUserRow[]> {
  const result = await pool.query<BlockedUserRow>(
    `SELECT u.id, u.name, u.avatar_url AS "avatarUrl", b.created_at AS "blockedAt"
     FROM user_blocks b
     JOIN users u ON u.id = b.blocked_id
     WHERE b.blocker_id = $1
     ORDER BY b.created_at DESC, u.id`,
    [blockerId],
  );
  return result.rows;
}

export async function isBlockedPair(a: string, b: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM user_blocks
     WHERE (blocker_id = $1 AND blocked_id = $2)
        OR (blocker_id = $2 AND blocked_id = $1)
     LIMIT 1`,
    [a, b],
  );
  return (result.rowCount ?? 0) > 0;
}
