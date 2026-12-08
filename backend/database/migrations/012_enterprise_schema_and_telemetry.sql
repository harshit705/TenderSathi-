-- 012_enterprise_schema_and_telemetry.sql
-- Add scheduler_status table, portal_health telemetry table, and data provenance columns

CREATE TABLE IF NOT EXISTS scheduler_status (
    id SERIAL PRIMARY KEY,
    pid INTEGER NOT NULL,
    host VARCHAR(255) NOT NULL,
    last_run TIMESTAMP,
    next_run TIMESTAMP,
    running_since TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'HEALTHY',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS portal_health (
    portal_name VARCHAR(100) PRIMARY KEY,
    current_status VARCHAR(50) DEFAULT 'ACTIVE',
    last_successful_run TIMESTAMP,
    last_failure TIMESTAMP,
    last_successful_record_count INTEGER DEFAULT 0,
    portal_response_time_ms DOUBLE PRECISION DEFAULT 0.0,
    failure_reason TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Data provenance and validation columns on tenders
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS sha256_fingerprint VARCHAR(64);
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS scraper_name VARCHAR(100);
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS scrape_method VARCHAR(50);
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS parser_version VARCHAR(50);
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS git_commit VARCHAR(40);
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS raw_html_hash VARCHAR(64);
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS last_verified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- Create composite UNIQUE index if not existing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_tenders_composite_key'
    ) THEN
        ALTER TABLE tenders ADD CONSTRAINT uq_tenders_composite_key UNIQUE (state, tender_id, department, publish_date);
    END IF;
EXCEPTION WHEN OTHERS THEN
    -- In case duplicates exist in legacy data, index will be created during safe purge phase
    NULL;
END $$;
