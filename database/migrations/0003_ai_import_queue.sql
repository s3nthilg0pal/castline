-- Castline — PostgreSQL-native AI Import Queue (Migration 0003)
-- Uses FOR UPDATE SKIP LOCKED dequeue, lease recovery, retry backoff (run_after), and pg_notify wakeups.

CREATE TABLE IF NOT EXISTS ai_import_jobs (
    id UUID PRIMARY KEY DEFAULT uuidv7(),
    status TEXT NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'processing', 'auto_created', 'needs_review', 'completed', 'failed')),
    storage_key TEXT NOT NULL,
    thumb_key TEXT NOT NULL,
    original_filename TEXT,
    mime_type TEXT NOT NULL,
    byte_size BIGINT NOT NULL CHECK (byte_size > 0),
    width INTEGER NOT NULL CHECK (width > 0),
    height INTEGER NOT NULL CHECK (height > 0),
    default_location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
    run_after TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_at TIMESTAMPTZ,
    locked_by TEXT,
    confidence TEXT CHECK (confidence IS NULL OR confidence IN ('high', 'medium', 'low')),
    model_used TEXT,
    extracted_data JSONB,
    error_message TEXT,
    created_car_id UUID REFERENCES cars(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ai_import_jobs_dequeue
    ON ai_import_jobs (run_after ASC, created_at ASC)
    WHERE status = 'queued';

CREATE INDEX IF NOT EXISTS idx_ai_import_jobs_stale_lock
    ON ai_import_jobs (locked_at ASC)
    WHERE status = 'processing';

CREATE INDEX IF NOT EXISTS idx_ai_import_jobs_status
    ON ai_import_jobs (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_ai_import_jobs_updated_at ON ai_import_jobs;
CREATE TRIGGER trg_ai_import_jobs_updated_at
    BEFORE UPDATE ON ai_import_jobs
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION notify_ai_import_job()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'queued' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
        PERFORM pg_notify('castline_ai_queue', NEW.id::text);
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ai_import_jobs_notify ON ai_import_jobs;
CREATE TRIGGER trg_ai_import_jobs_notify
    AFTER INSERT OR UPDATE OF status ON ai_import_jobs
    FOR EACH ROW
    EXECUTE FUNCTION notify_ai_import_job();
