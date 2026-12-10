ALTER TABLE users ADD COLUMN IF NOT EXISTS apple_id text UNIQUE;

CREATE TABLE IF NOT EXISTS apple_credentials (
  user_id                  uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_ciphertext text NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);
