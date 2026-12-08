-- 013_add_portal_name_to_tenders.sql
-- tender_repository.py upserts a portal_name column into tenders (added in d9d5707)
-- but no migration ever created it, so every upsert has been failing with
-- 'column "portal_name" of relation "tenders" does not exist' and 0 rows land.

ALTER TABLE tenders ADD COLUMN IF NOT EXISTS portal_name VARCHAR(100);
