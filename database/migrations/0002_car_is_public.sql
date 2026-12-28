ALTER TABLE cars
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_cars_public_active
  ON cars (created_at DESC, id DESC)
  WHERE is_public = TRUE AND archived_at IS NULL AND ownership_status = 'owned';
