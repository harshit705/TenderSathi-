import logging
from datetime import datetime
from database.db_manager import DBManager

logger = logging.getLogger("TenderSystem.SystemRepository")

class SystemRepository:
    def __init__(self, db: DBManager):
        self.db = db
        self.param_char = "%s"

    def insert_scraper_logs(self, execution_metrics) -> None:
        if not execution_metrics or not execution_metrics.scrapers:
            return

        query = f"""
        INSERT INTO scraper_logs (
            run_id, portal_name, status, run_time, records_found,
            records_upserted, failed_rows, duration_seconds, error_message
        ) VALUES ({self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char})
        """
        run_id = execution_metrics.run_id
        run_time = execution_metrics.start_time.strftime("%Y-%m-%d %H:%M:%S")
        data_to_insert = [
            (
                run_id,
                s.portal_name,
                s.status.value.upper(),
                run_time,
                s.tenders_found,
                s.tenders_added,
                s.errors,
                s.duration_seconds,
                " | ".join(s.error_messages) if s.error_messages else None,
            )
            for s in execution_metrics.scrapers
        ]
        try:
            with self.db._connection() as conn:
                conn.cursor().executemany(query, data_to_insert)
            logger.info(f"Successfully inserted {len(data_to_insert)} scraper logs into database.")
        except Exception as e:
            logger.error(f"Error inserting scraper logs to DB: {e}", exc_info=True)

    def insert_scraper_log_single(
        self,
        run_id: str,
        portal_name: str,
        status: str,
        records_found: int,
        records_upserted: int,
        failed_rows: int = 0,
        duration_seconds: float = 0.0,
        error_message: str = None,
    ) -> None:
        query = f"""
        INSERT INTO scraper_logs (
            run_id, portal_name, status, run_time, records_found,
            records_upserted, failed_rows, duration_seconds, error_message
        ) VALUES ({self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char},{self.param_char})
        """
        run_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        try:
            with self.db._connection() as conn:
                conn.cursor().execute(
                    query,
                    (run_id, portal_name, status.upper(), run_time,
                     records_found, records_upserted, failed_rows,
                     duration_seconds, error_message),
                )
            logger.info(f"Inserted scraper log for {portal_name}: {records_found} raw, {records_upserted} new.")
        except Exception as e:
            logger.error(f"Error inserting single scraper log for {portal_name}: {e}", exc_info=True)

    def start_scraper_run(self, run_id: str, portal: str, started_at: datetime) -> None:
        """Inserts an initial record in scraper_runs tracking a portal execution start."""
        query = f"""
        INSERT INTO scraper_runs (run_id, portal, started_at, status)
        VALUES ({self.param_char}, {self.param_char}, {self.param_char}, 'RUNNING')
        """
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(query, (run_id, portal, started_at.strftime("%Y-%m-%d %H:%M:%S")))
            logger.info(f"Scraper run started: {portal} (Run ID: {run_id}).")
        except Exception as e:
            logger.error(f"Error inserting scraper run start for {portal}: {e}", exc_info=True)

    def update_scraper_run(
        self,
        run_id: str,
        portal: str,
        completed_at: datetime,
        duration: float,
        status: str,
        records_scraped: int,
        records_inserted: int,
        records_updated: int,
        records_skipped: int,
        errors: str = None
    ) -> None:
        """Updates a scraper run record with final execution metrics and status."""
        query = f"""
        UPDATE scraper_runs
        SET completed_at = {self.param_char},
            duration = {self.param_char},
            status = {self.param_char},
            records_scraped = {self.param_char},
            records_inserted = {self.param_char},
            records_updated = {self.param_char},
            records_skipped = {self.param_char},
            errors = {self.param_char}
        WHERE run_id = {self.param_char} AND portal = {self.param_char}
        """
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(query, (
                    completed_at.strftime("%Y-%m-%d %H:%M:%S"),
                    duration,
                    status.upper(),
                    records_scraped,
                    records_inserted,
                    records_updated,
                    records_skipped,
                    errors,
                    run_id,
                    portal
                ))
            logger.info(f"Scraper run updated: {portal} ({status}). Scraped: {records_scraped}, Inserted: {records_inserted}.")
        except Exception as e:
            logger.error(f"Error updating scraper run for {portal}: {e}", exc_info=True)

    def add_to_retry_queue(self, portal: str, run_id: str, attempt_number: int, next_attempt_at: datetime, error_message: str) -> None:
        """Adds a portal scraper execution failure to the retry queue with exponential backoff."""
        from datetime import timedelta
        if attempt_number == 1:
            next_attempt_at = datetime.now() + timedelta(seconds=30)
        elif attempt_number == 2:
            next_attempt_at = datetime.now() + timedelta(minutes=2)
        elif attempt_number == 3:
            next_attempt_at = datetime.now() + timedelta(minutes=10)
        else:
            next_attempt_at = datetime.now() + timedelta(hours=4)

        query = f"""
        INSERT INTO scraper_retry_queue (portal, run_id, attempt_number, next_attempt_at, error_message, status)
        VALUES ({self.param_char}, {self.param_char}, {self.param_char}, {self.param_char}, {self.param_char}, 'PENDING')
        """
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(query, (
                    portal,
                    run_id,
                    attempt_number,
                    next_attempt_at.strftime("%Y-%m-%d %H:%M:%S"),
                    error_message
                ))
            logger.info(f"Added to retry queue: {portal} (Attempt {attempt_number}, Exponential backoff next run: {next_attempt_at}).")
        except Exception as e:
            logger.error(f"Error adding {portal} to retry queue: {e}", exc_info=True)

    def update_portal_health(
        self,
        portal_name: str,
        status: str,
        records_found: int = 0,
        response_time_ms: float = 0.0,
        failure_reason: str = None
    ) -> None:
        """Updates real-time telemetry for a state portal."""
        query = f"""
        INSERT INTO portal_health (
            portal_name, current_status, last_successful_run, last_failure,
            last_successful_record_count, portal_response_time_ms, failure_reason, updated_at
        ) VALUES ({self.param_char}, {self.param_char}, 
            CASE WHEN {self.param_char} = 'ACTIVE' THEN NOW() ELSE NULL END,
            CASE WHEN {self.param_char} != 'ACTIVE' THEN NOW() ELSE NULL END,
            {self.param_char}, {self.param_char}, {self.param_char}, NOW()
        )
        ON CONFLICT(portal_name) DO UPDATE SET
            current_status = EXCLUDED.current_status,
            last_successful_run = COALESCE(EXCLUDED.last_successful_run, portal_health.last_successful_run),
            last_failure = COALESCE(EXCLUDED.last_failure, portal_health.last_failure),
            last_successful_record_count = CASE WHEN EXCLUDED.current_status = 'ACTIVE' THEN EXCLUDED.last_successful_record_count ELSE portal_health.last_successful_record_count END,
            portal_response_time_ms = EXCLUDED.portal_response_time_ms,
            failure_reason = EXCLUDED.failure_reason,
            updated_at = NOW()
        """
        try:
            with self.db._connection() as conn:
                conn.cursor().execute(query, (
                    portal_name, status.upper(), status.upper(), status.upper(),
                    records_found, response_time_ms, failure_reason
                ))
        except Exception as e:
            logger.error(f"Error updating portal health for {portal_name}: {e}", exc_info=True)

    def update_scheduler_heartbeat(self, pid: int, host: str, status: str = "HEALTHY", next_run: datetime = None) -> None:
        """Writes live heartbeat ticks to scheduler_status table."""
        from datetime import timedelta
        nxt = next_run or (datetime.now() + timedelta(hours=4))
        query = f"""
        INSERT INTO scheduler_status (id, pid, host, last_run, next_run, status, updated_at)
        VALUES (1, {self.param_char}, {self.param_char}, NOW(), {self.param_char}, {self.param_char}, NOW())
        ON CONFLICT(id) DO UPDATE SET
            pid = EXCLUDED.pid,
            host = EXCLUDED.host,
            last_run = NOW(),
            next_run = EXCLUDED.next_run,
            status = EXCLUDED.status,
            updated_at = NOW()
        """
        try:
            with self.db._connection() as conn:
                conn.cursor().execute(query, (pid, host, nxt.strftime("%Y-%m-%d %H:%M:%S"), status))
        except Exception as e:
            logger.error(f"Error updating scheduler heartbeat: {e}", exc_info=True)

    def get_pending_retries(self) -> list:
        """Retrieves pending retry jobs that are due for execution."""
        query = f"""
        SELECT id, portal, run_id, attempt_number, next_attempt_at, error_message
        FROM scraper_retry_queue
        WHERE status = 'PENDING' AND next_attempt_at <= NOW()
        ORDER BY next_attempt_at ASC
        """
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(query)
                cols = ['id', 'portal', 'run_id', 'attempt_number', 'next_attempt_at', 'error_message']
                return [dict(zip(cols, row)) for row in cur.fetchall()]
        except Exception as e:
            logger.error(f"Error fetching pending retries: {e}", exc_info=True)
            return []

    def update_retry_status(self, job_id: int, status: str) -> None:
        """Updates the status of a retry queue job."""
        query = f"UPDATE scraper_retry_queue SET status = {self.param_char} WHERE id = {self.param_char}"
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(query, (status.upper(), job_id))
            logger.info(f"Updated retry job {job_id} to status {status}.")
        except Exception as e:
            logger.error(f"Error updating retry job {job_id} status: {e}", exc_info=True)

    def get_latest_scraper_runs(self) -> list:
        """Fetches the latest execution run statistics for each portal."""
        query = """
        SELECT DISTINCT ON (portal) 
            id, run_id, portal, started_at, completed_at, duration, status, 
            records_scraped, records_inserted, records_updated, records_skipped, errors
        FROM scraper_runs
        ORDER BY portal, started_at DESC
        """
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(query)
                cols = [
                    'id', 'run_id', 'portal', 'started_at', 'completed_at', 'duration', 'status',
                    'records_scraped', 'records_inserted', 'records_updated', 'records_skipped', 'errors'
                ]
                return [dict(zip(cols, row)) for row in cur.fetchall()]
        except Exception as e:
            logger.error(f"Error loading latest scraper runs: {e}", exc_info=True)
            return []


