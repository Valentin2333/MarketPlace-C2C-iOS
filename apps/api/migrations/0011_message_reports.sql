CREATE TABLE IF NOT EXISTS message_reports (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id    uuid REFERENCES messages(id) ON DELETE SET NULL,
  listing_id    uuid REFERENCES listings(id) ON DELETE SET NULL,
  sender_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  reporter_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason        text NOT NULL CHECK (reason IN ('harassment', 'scam', 'inappropriate', 'other')),
  body_snapshot text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  seen          boolean NOT NULL DEFAULT false,
  dismissed     boolean NOT NULL DEFAULT false,
  UNIQUE (message_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS message_reports_reporter_id_idx ON message_reports (reporter_id);
CREATE INDEX IF NOT EXISTS message_reports_open_idx ON message_reports (created_at) WHERE dismissed = false;
