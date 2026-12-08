-- 007_scraper_runs.sql
-- Create scraper_runs table to track detailed scraper execution histories

CREATE TABLE IF NOT EXISTS scraper_runs (
    id SERIAL PRIMARY KEY,
    run_id VARCHAR(100) NOT NULL,
    portal VARCHAR(255) NOT NULL,
    started_at TIMESTAMP NOT NULL,
    completed_at TIMESTAMP,
    duration REAL,
    status VARCHAR(50) NOT NULL,
    records_scraped INTEGER DEFAULT 0,
    records_inserted INTEGER DEFAULT 0,
    records_updated INTEGER DEFAULT 0,
    records_skipped INTEGER DEFAULT 0,
    errors TEXT
);

CREATE INDEX IF NOT EXISTS idx_scraper_runs_portal_started ON scraper_runs (portal, started_at);
CREATE INDEX IF NOT EXISTS idx_scraper_runs_status ON scraper_runs (status);
