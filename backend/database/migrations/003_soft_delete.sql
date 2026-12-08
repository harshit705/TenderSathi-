-- 003_soft_delete.sql
-- Add soft-delete columns to tenders table

ALTER TABLE tenders ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT FALSE;
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS deleted_reason VARCHAR(255);
ALTER TABLE tenders ADD COLUMN IF NOT EXISTS deleted_by VARCHAR(100);
