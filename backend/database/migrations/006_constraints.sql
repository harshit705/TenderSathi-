-- 006_constraints.sql
-- Add CHECK constraints for controlled metadata values on tenders table

ALTER TABLE tenders DROP CONSTRAINT IF EXISTS chk_tenders_data_source;
ALTER TABLE tenders ADD CONSTRAINT chk_tenders_data_source CHECK (data_source IN ('live', 'seed', 'api_sync', 'manual'));

ALTER TABLE tenders DROP CONSTRAINT IF EXISTS chk_tenders_environment;
ALTER TABLE tenders ADD CONSTRAINT chk_tenders_environment CHECK (environment IN ('development', 'staging', 'production'));
