import { pool } from "./pool.js";

export const MESSAGE_REPORT_REASONS = [
  "harassment",
  "scam",
  "inappropriate",
  "other",
] as const;

export interface ReportableMessage {
  id: string;
  listing_id: string;
  sender_id: string;
  receiver_id: string;
  body: string;
}

export async function findReportableMessage(
  messageId: string,
): Promise<ReportableMessage | null> {
  const result = await pool.query<ReportableMessage>(
    "SELECT id, listing_id, sender_id, receiver_id, body FROM messages WHERE id = $1",
    [messageId],
  );
  return result.rows[0] ?? null;
}

export async function createMessageReport(
  message: ReportableMessage,
  reporterId: string,
  reason: string,
): Promise<{ id: string } | { duplicate: true }> {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO message_reports
       (message_id, listing_id, sender_id, reporter_id, reason, body_snapshot)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (message_id, reporter_id) DO NOTHING
     RETURNING id`,
    [
      message.id,
      message.listing_id,
      message.sender_id,
      reporterId,
      reason,
      message.body,
    ],
  );
  const row = result.rows[0];
  return row ? { id: row.id } : { duplicate: true };
}

export interface MessageReportGroup {
  reportId: string;
  messageId: string | null;
  listingId: string | null;
  listingTitle: string | null;
  senderId: string | null;
  senderName: string | null;
  bodySnapshot: string;
  count: number;
  unseenCount: number;
  reasons: string[];
  lastReportedAt: string;
}

export async function listGroupedMessageReports(): Promise<
  MessageReportGroup[]
> {
  const result = await pool.query<MessageReportGroup>(
    `SELECT (array_agg(r.id ORDER BY r.created_at DESC))[1] AS "reportId",
            (array_agg(r.message_id))[1] AS "messageId",
            (array_agg(r.listing_id ORDER BY r.created_at DESC))[1] AS "listingId",
            (array_agg(l.title ORDER BY r.created_at DESC))[1] AS "listingTitle",
            (array_agg(r.sender_id ORDER BY r.created_at DESC))[1] AS "senderId",
            (array_agg(s.name ORDER BY r.created_at DESC))[1] AS "senderName",
            (array_agg(r.body_snapshot ORDER BY r.created_at DESC))[1] AS "bodySnapshot",
            COUNT(*)::int AS count,
            COUNT(*) FILTER (WHERE r.seen = false)::int AS "unseenCount",
            array_agg(DISTINCT r.reason) AS reasons,
            MAX(r.created_at) AS "lastReportedAt"
     FROM message_reports r
     LEFT JOIN listings l ON l.id = r.listing_id
     LEFT JOIN users s ON s.id = r.sender_id
     WHERE r.dismissed = false
     GROUP BY COALESCE(r.message_id, r.id)
     ORDER BY MAX(r.created_at) DESC`,
  );
  return result.rows;
}

const GROUP_OF_REPORT = `
  SELECT r.id FROM message_reports r
  JOIN message_reports anchor ON anchor.id = $1
  WHERE r.dismissed = false
    AND (r.id = anchor.id
         OR (anchor.message_id IS NOT NULL AND r.message_id = anchor.message_id))`;

export interface MessageReportDetail {
  message: { id: string | null; body: string; sentAt: string | null };
  sender: { id: string; name: string | null; email: string } | null;
  listing: { id: string; title: string } | null;
  reports: {
    id: string;
    reason: string;
    created_at: string;
    reporter_id: string;
    reporter_email: string;
    reporter_name: string | null;
  }[];
}

export async function getMessageReportDetail(
  reportId: string,
): Promise<MessageReportDetail | null> {
  const anchor = await pool.query<{
    message_id: string | null;
    body_snapshot: string;
    sent_at: string | null;
    sender_id: string | null;
    sender_name: string | null;
    sender_email: string | null;
    listing_id: string | null;
    listing_title: string | null;
  }>(
    `SELECT r.message_id, r.body_snapshot, m.created_at AS sent_at,
            s.id AS sender_id, s.name AS sender_name, s.email AS sender_email,
            l.id AS listing_id, l.title AS listing_title
     FROM message_reports r
     LEFT JOIN messages m ON m.id = r.message_id
     LEFT JOIN users s ON s.id = r.sender_id
     LEFT JOIN listings l ON l.id = r.listing_id
     WHERE r.id = $1 AND r.dismissed = false`,
    [reportId],
  );
  const row = anchor.rows[0];
  if (!row) return null;

  const reports = await pool.query<MessageReportDetail["reports"][number]>(
    `SELECT r.id, r.reason, r.created_at, r.reporter_id,
            u.email AS reporter_email, u.name AS reporter_name
     FROM message_reports r
     JOIN users u ON u.id = r.reporter_id
     WHERE r.id IN (${GROUP_OF_REPORT})
     ORDER BY r.created_at DESC`,
    [reportId],
  );

  return {
    message: {
      id: row.message_id,
      body: row.body_snapshot,
      sentAt: row.sent_at,
    },
    sender:
      row.sender_id && row.sender_email
        ? { id: row.sender_id, name: row.sender_name, email: row.sender_email }
        : null,
    listing:
      row.listing_id && row.listing_title !== null
        ? { id: row.listing_id, title: row.listing_title }
        : null,
    reports: reports.rows,
  };
}

export async function markMessageReportsSeen(
  reportId: string,
): Promise<boolean> {
  const result = await pool.query(
    `UPDATE message_reports SET seen = true WHERE id IN (${GROUP_OF_REPORT})`,
    [reportId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function dismissMessageReports(
  reportId: string,
): Promise<boolean> {
  const result = await pool.query(
    `UPDATE message_reports SET dismissed = true WHERE id IN (${GROUP_OF_REPORT})`,
    [reportId],
  );
  return (result.rowCount ?? 0) > 0;
}
