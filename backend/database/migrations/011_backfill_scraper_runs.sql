-- 011_backfill_scraper_runs.sql
-- Backfill historical logs from scraper_logs into the new scraper_runs table for dashboard continuity

INSERT INTO scraper_runs (
    run_id, portal, started_at, completed_at, duration, status, 
    records_scraped, records_inserted, records_updated, records_skipped, errors
)
SELECT 
    run_id, 
    portal_name, 
    run_time::timestamp, 
    run_time::timestamp + (duration_seconds || ' seconds')::INTERVAL, 
    duration_seconds, 
    status, 
    records_found, 
    records_upserted, 
    0, 
    0, 
    error_message
FROM scraper_logs
ON CONFLICT DO NOTHING;
