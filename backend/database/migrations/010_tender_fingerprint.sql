-- 010_tender_fingerprint.sql
-- Add fingerprint column to tenders table and backfill values for existing rows

ALTER TABLE tenders ADD COLUMN IF NOT EXISTS fingerprint VARCHAR(64);

-- Compute and backfill fingerprints for existing rows using normalized portal, alphanumeric tender_id, alphanumeric department, and closing_date
UPDATE tenders 
SET fingerprint = md5(
    lower(trim(coalesce(state, ''))) || '|' || 
    lower(regexp_replace(coalesce(tender_id, ''), '[^a-zA-Z0-9]', '', 'g')) || '|' || 
    lower(regexp_replace(coalesce(department, ''), '[^a-zA-Z0-9]', '', 'g')) || '|' || 
    coalesce(closing_date::text, '')
)
WHERE fingerprint IS NULL;

-- Enforce UNIQUE constraint on fingerprint for robust deduplication
ALTER TABLE tenders ADD CONSTRAINT uq_tenders_fingerprint UNIQUE (fingerprint);
