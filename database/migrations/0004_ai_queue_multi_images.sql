-- Castline — Multi-photo support for AI Import Queue (Migration 0004)
-- Stores all photos for one car under a single ai_import_jobs record.

CREATE TABLE IF NOT EXISTS ai_import_job_images (
    id UUID PRIMARY KEY DEFAULT uuidv7(),
    job_id UUID NOT NULL REFERENCES ai_import_jobs(id) ON DELETE CASCADE,
    storage_key TEXT NOT NULL,
    thumb_key TEXT NOT NULL,
    original_filename TEXT,
    mime_type TEXT NOT NULL,
    byte_size BIGINT NOT NULL CHECK (byte_size > 0),
    width INTEGER NOT NULL CHECK (width > 0),
    height INTEGER NOT NULL CHECK (height > 0),
    sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_import_job_images_job_order
    ON ai_import_job_images (job_id, sort_order ASC, created_at ASC);

-- Backfill existing single-photo jobs so every job has a corresponding row in ai_import_job_images.
INSERT INTO ai_import_job_images (
    job_id, storage_key, thumb_key, original_filename, mime_type,
    byte_size, width, height, sort_order, created_at
)
SELECT
    j.id, j.storage_key, j.thumb_key, j.original_filename, j.mime_type,
    j.byte_size, j.width, j.height, 0, j.created_at
FROM ai_import_jobs j
WHERE NOT EXISTS (
    SELECT 1 FROM ai_import_job_images i WHERE i.job_id = j.id
);
