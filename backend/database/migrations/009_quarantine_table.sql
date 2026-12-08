-- 009_quarantine_table.sql
-- Create quarantine_tenders table to hold records failing core scraper validations

CREATE TABLE IF NOT EXISTS quarantine_tenders (
    id SERIAL PRIMARY KEY,
    tender_id VARCHAR(200),
    title TEXT,
    portal VARCHAR(255),
    department TEXT,
    closing_date DATE,
    raw_data TEXT,
    quarantine_reason TEXT,
    quarantined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_quarantine_portal ON quarantine_tenders (portal);
