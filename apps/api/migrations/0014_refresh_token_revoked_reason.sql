ALTER TABLE refresh_tokens
  ADD COLUMN IF NOT EXISTS revoked_reason text
  CHECK (revoked_reason IN ('rotated', 'logout', 'password_reset', 'account_deleted', 'banned', 'account_linked'));
