-- 014_create_erp_bids.sql
-- Table for user bid records linked to authoritative tenders

CREATE TABLE IF NOT EXISTS erp_bids (
    id VARCHAR(255) PRIMARY KEY,
    tender_id VARCHAR(255) NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stage VARCHAR(50) NOT NULL DEFAULT 'applied',
    match_score INTEGER NOT NULL DEFAULT 75 CHECK (match_score >= 0 AND match_score <= 100),
    submitted_on DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_erp_bids_tender FOREIGN KEY (tender_id) REFERENCES tenders(tender_id) ON DELETE RESTRICT,
    CONSTRAINT uq_erp_bids_user_tender UNIQUE (user_id, tender_id)
);

-- Manual Rollback Command (Run manually if needed; DBManager is forward-only):
-- DROP TABLE IF EXISTS erp_bids CASCADE;
