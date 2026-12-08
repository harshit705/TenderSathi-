-- 005_indexes.sql
-- Create performance indexes on tenders table

CREATE INDEX IF NOT EXISTS idx_tenders_is_deleted ON tenders (is_deleted);
CREATE INDEX IF NOT EXISTS idx_tenders_state ON tenders (state);
CREATE INDEX IF NOT EXISTS idx_tenders_closing_date ON tenders (closing_date);
CREATE INDEX IF NOT EXISTS idx_tenders_data_source ON tenders (data_source);
CREATE INDEX IF NOT EXISTS idx_tenders_environment ON tenders (environment);
