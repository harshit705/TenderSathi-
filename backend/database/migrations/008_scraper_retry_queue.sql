-- 008_scraper_retry_queue.sql
-- Create scraper_retry_queue table to handle scraper retry orchestration

CREATE TABLE IF NOT EXISTS scraper_retry_queue (
    id SERIAL PRIMARY KEY,
    portal VARCHAR(255) NOT NULL,
    run_id VARCHAR(100) NOT NULL,
    attempt_number INTEGER DEFAULT 1,
    next_attempt_at TIMESTAMP NOT NULL,
    error_message TEXT,
    status VARCHAR(50) DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_scraper_retry_next_attempt ON scraper_retry_queue (next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_scraper_retry_status ON scraper_retry_queue (status);
