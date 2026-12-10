CREATE INDEX IF NOT EXISTS listings_active_created_id_idx
  ON listings (created_at, id) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS listings_active_price_id_idx
  ON listings (price, id) WHERE status = 'active';

CREATE INDEX IF NOT EXISTS messages_listing_created_id_idx
  ON messages (listing_id, created_at, id);
