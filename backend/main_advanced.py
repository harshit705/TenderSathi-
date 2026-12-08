"""
main_advanced.py - Advanced main orchestration with metrics, health checks, and monitoring.

This is an improved version of main.py that includes:
- Execution metrics collection
- Data quality checks
- Health monitoring
- Better error handling
- Performance tracking
"""
import uuid
import os
import sys
from datetime import datetime, timedelta
from pathlib import Path
import argparse
import schedule
import time
import logging.handlers


from database.db_manager import DBManager
from repositories.tender_repository import TenderRepository
from repositories.system_repository import SystemRepository
from logger import setup_logger, SafeRotatingFileHandler

from scrapers import SCRAPER_FACTORIES

from utils import (
    MetricsCollector, ExecutionMetrics, ScrapeStatus,
    DataQualityChecker, DuplicateDetector, HealthChecker
)
from utils.validate_output import validate_exported_csv
from config import LOGS_DIR, EXPORTS_DIR

logger = setup_logger("TenderSystem.MainAdvanced")


class AdvancedTenderExtractionSystem:
    """
    Advanced orchestration for tender data extraction with full monitoring.
    """
    
    def __init__(self, progress_callback=None, cancel_event=None, skip_portals=None, portals=None):

        self.db = DBManager()
        self.tender_repo = TenderRepository(self.db)
        self.system_repo = SystemRepository(self.db)
        self._progress_callback = progress_callback
        self._cancel_event = cancel_event
        self._skip_portals = skip_portals or set()
        self.metrics_dir = LOGS_DIR / "metrics"
        self.metrics_collector = MetricsCollector(self.metrics_dir)
        self.run_id = str(uuid.uuid4())[:8]
        self.execution_metrics = ExecutionMetrics(
            run_id=self.run_id,
            start_time=datetime.now()
        )
        
        # Scrapers to run
        self.scrapers = [f() for f in SCRAPER_FACTORIES]
        if portals:
            portals_lower = [p.lower() for p in portals]
            self.scrapers = [
                s for s in self.scrapers 
                if s.state_name.lower() in portals_lower or s.__class__.__name__.lower() in portals_lower
            ]
    
    def run(self):
        """Execute the complete extraction process."""
        logger.info(f"Starting Advanced Tender Extraction System (Run ID: {self.run_id})")
        
        lock_file = LOGS_DIR / "scraper.lock"
        if lock_file.exists():
            content = ""
            try:
                content = lock_file.read_text().strip()
            except Exception:
                pass

            pid = int(content) if content.isdigit() else None
            mtime = lock_file.stat().st_mtime
            age_seconds = time.time() - mtime

            # If PID exists, check if process is actually running
            pid_alive = False
            if pid and pid != os.getpid():
                try:
                    import psutil
                    proc = psutil.Process(pid)
                    pid_alive = proc.is_running() and proc.status() != psutil.STATUS_ZOMBIE
                except Exception:
                    pid_alive = False

            if pid_alive and age_seconds < 1200:
                logger.error(f"Another scraper instance (PID {pid}) is currently running. Skipping.")
                sys.exit(1)
            else:
                logger.warning(f"Removing stale lock file (PID: {pid}, age: {int(age_seconds)}s). Reclaiming lock.")
                try:
                    lock_file.unlink()
                except Exception:
                    pass

        # Write lock
        try:
            lock_file.write_text(str(os.getpid()))
        except Exception as e:
            logger.warning(f"Could not write lock file: {e}")

        def _heartbeat_lock():
            try:
                lock_file.touch()
            except Exception as e:
                logger.warning(f"Could not refresh lock file heartbeat: {e}")
        
        try:
            # Pre-execution health checks
            self._perform_health_checks()
            
            all_tenders = []
            
            logger.info("Fetching existing IDs from database for deduplication...")
            existing_ids = self.tender_repo.get_existing_ids()
            logger.info(f"Loaded {len(existing_ids)} existing IDs.")
            
            # Run scrapers with a bounded thread pool to avoid OOM and session rate limiting
            # Run scrapers with a bounded thread pool to avoid OOM and session rate limiting
            MAX_PARALLEL_SCRAPERS = int(os.environ.get("MAX_PARALLEL_SCRAPERS", "3"))
            from concurrent.futures import ThreadPoolExecutor, as_completed
            import json
            futures = {}
            
            with ThreadPoolExecutor(max_workers=MAX_PARALLEL_SCRAPERS) as executor:
                for scraper in self.scrapers:
                    if scraper.state_name in self._skip_portals:
                        logger.info(f"Skipping {scraper.state_name} — already completed in previous run.")
                        continue
                    scraper.existing_ids = existing_ids.copy()
                    logger.info(f"Submitting {scraper.state_name} scraper to ThreadPoolExecutor...")
                    scraper.metrics.start_time = datetime.now()
                    
                    # Start scraper run tracking in DB
                    self.system_repo.start_scraper_run(
                        run_id=self.run_id,
                        portal=scraper.state_name,
                        started_at=scraper.metrics.start_time
                    )
                    
                    future = executor.submit(scraper.extract_tenders)
                    futures[future] = scraper

                for future in as_completed(futures):
                    # Check cancellation between portal completions
                    if self._cancel_event and self._cancel_event.is_set():
                        logger.info("Cancellation requested — stopping after current portal.")
                        executor.shutdown(wait=False, cancel_futures=True)
                        break

                    scraper = futures[future]
                    try:
                        tenders = future.result()

                        # Flush this state's tenders immediately so they're visible via the API
                        inserted, failed_rows = 0, 0
                        if tenders:
                            logger.info(f"Upserting {len(tenders)} records for {scraper.state_name}...")
                            for t in tenders:
                                if isinstance(t, dict):
                                    t['data_source'] = 'live'
                                    t['environment'] = 'production'
                                    t['sync_run_id'] = self.run_id
                                    t['created_by'] = 'scraper'
                                else:
                                    t.data_source = 'live'
                                    t.environment = 'production'
                                    t.sync_run_id = self.run_id
                                    t.created_by = 'scraper'
                            inserted, failed_rows = self.tender_repo.upsert_tenders(tenders)

                        # Read diagnostic counters exposed by each scraper
                        ht = getattr(scraper, "health_telemetry", {})
                        n_raw = ht.get("n_raw", getattr(scraper, "n_raw", len(tenders)))
                        n_duplicate = ht.get("n_duplicate", getattr(scraper, "n_duplicate", 0))

                        # extract_tenders() returns an empty list (not an exception) when the
                        # portal was flat-out unreachable — without this check that reads as a
                        # clean "SUCCESS, 0 records" indistinguishable from a portal that's just
                        # quiet that day, hiding dead/misconfigured URLs from monitoring.
                        connection_failed = bool(ht.get("connection_failed"))
                        run_status = "FAILED" if connection_failed else "SUCCESS"
                        portal_status = "DEGRADED" if connection_failed else "ACTIVE"
                        failure_reason = "Portal unreachable after 3 connection attempts" if connection_failed else None

                        # Add scraper metrics
                        scraper.metrics.tenders_found = n_raw
                        scraper.metrics.tenders_valid = len(tenders)
                        scraper.metrics.tenders_added = inserted
                        scraper.metrics.status = ScrapeStatus.FAILED if connection_failed else ScrapeStatus.SUCCESS
                        scraper.metrics.finalize()
                        self.execution_metrics.add_scraper_metrics(scraper.metrics)

                        # Update portal health telemetry table
                        self.system_repo.update_portal_health(
                            portal_name=scraper.state_name,
                            status=portal_status,
                            records_found=n_raw,
                            response_time_ms=scraper.metrics.duration_seconds * 1000.0,
                            failure_reason=failure_reason
                        )

                        # Update scraper runs database record
                        self.system_repo.update_scraper_run(
                            run_id=self.run_id,
                            portal=scraper.state_name,
                            completed_at=scraper.metrics.end_time,
                            duration=scraper.metrics.duration_seconds,
                            status=run_status,
                            records_scraped=n_raw,
                            records_inserted=inserted,
                            records_updated=n_duplicate,
                            records_skipped=max(0, n_raw - inserted - n_duplicate),
                            errors=failure_reason
                        )

                        # Persist log immediately so restarts don't lose it
                        self.system_repo.insert_scraper_log_single(
                            run_id=self.run_id,
                            portal_name=scraper.state_name,
                            status=run_status,
                            records_found=n_raw,
                            records_upserted=inserted,
                            failed_rows=scraper.metrics.errors,
                            duration_seconds=scraper.metrics.duration_seconds,
                            error_message=failure_reason,
                        )

                        all_tenders.extend(tenders)
                        
                        # Structured JSON log
                        log_json = json.dumps({
                            "portal": scraper.state_name,
                            "status": "ACTIVE",
                            "duration_seconds": round(scraper.metrics.duration_seconds, 2),
                            "records_scraped": n_raw,
                            "records_inserted": inserted,
                            "records_updated": n_duplicate,
                            "records_skipped": max(0, n_raw - inserted - n_duplicate),
                            "duplicates": n_duplicate,
                            "scraper_version": getattr(scraper, "version", "2.1.0")
                        })
                        logger.info(f"STRUCTURED_TELEMETRY: {log_json}")

                        if self._progress_callback:
                            self._progress_callback(scraper.state_name, len(tenders), True)

                        _heartbeat_lock()

                    except Exception as e:
                        logger.error(f"Error with {scraper.state_name}: {e}", exc_info=True)
                        scraper.metrics.add_error(str(e))
                        scraper.metrics.status = ScrapeStatus.FAILED
                        scraper.metrics.finalize()
                        self.execution_metrics.add_scraper_metrics(scraper.metrics)
                        
                        # Update portal health telemetry table as DEGRADED / OFFLINE
                        self.system_repo.update_portal_health(
                            portal_name=scraper.state_name,
                            status="DEGRADED",
                            records_found=0,
                            response_time_ms=scraper.metrics.duration_seconds * 1000.0,
                            failure_reason=str(e)
                        )

                        # Update scraper runs database record
                        self.system_repo.update_scraper_run(
                            run_id=self.run_id,
                            portal=scraper.state_name,
                            completed_at=scraper.metrics.end_time,
                            duration=scraper.metrics.duration_seconds,
                            status="FAILED",
                            records_scraped=0,
                            records_inserted=0,
                            records_updated=0,
                            records_skipped=0,
                            errors=str(e)
                        )

                        # Exponential backoff retry queue handling
                        self.system_repo.add_to_retry_queue(
                            portal=scraper.state_name,
                            run_id=self.run_id,
                            attempt_number=1,
                            next_attempt_at=datetime.now(),
                            error_message=str(e)
                        )

                        # Persist failure log immediately
                        self.system_repo.insert_scraper_log_single(
                            run_id=self.run_id,
                            portal_name=scraper.state_name,
                            status="FAILED",
                            records_found=0,
                            records_upserted=0,
                            failed_rows=scraper.metrics.errors,
                            duration_seconds=scraper.metrics.duration_seconds,
                            error_message=str(e),
                        )
                        if self._progress_callback:
                            self._progress_callback(scraper.state_name, 0, False)

                        _heartbeat_lock()
            
            logger.info(f"Total tenders collected: {len(all_tenders)}")
            
            # Data quality checks
            self._perform_quality_checks(all_tenders)
            
            # Duplicate detection
            self._detect_duplicates(all_tenders)
            
            if not all_tenders:
                logger.warning("No tenders collected across all portals.")
            
            # Delete expired tenders
            try:
                logger.info("Starting cleanup: removing expired tenders...")
                self.tender_repo.delete_expired_tenders()
            except Exception as e:
                logger.error(f"Error during cleanup: {e}")

            logger.info("Skipping local file export, system is configured for dynamic database downloads.")
            
            # Post-execution health checks
            self._perform_health_checks()
            
            logger.info("--- Extraction Process Completed Successfully ---")
            self.execution_metrics.finalize()
            
        except Exception as e:
            logger.error(f"Critical error in extraction system: {e}", exc_info=True)
            self.execution_metrics.finalize()
            raise
        
        finally:
            # Clean lock file
            if lock_file.exists():
                try:
                    lock_file.unlink()
                    logger.info("Lock file removed.")
                except Exception as e:
                    logger.warning(f"Could not remove lock file: {e}")
            # Always save metrics
            self._save_metrics()
    
    def _perform_health_checks(self):
        """Perform system health checks."""
        logger.info("Performing health checks...")
        
        # Database health
        db_health = HealthChecker.check_database_health(self.db)
        logger.info(f"Database health: {db_health['status']}")
        
        # Data freshness
        freshness = HealthChecker.check_data_freshness(self.db, hours_threshold=24)
        logger.info(f"Data freshness: {freshness['status']} "
                    f"({freshness.get('freshness_percentage', 0):.1f}% recent)")
    
    def _perform_quality_checks(self, tenders):
        """Perform data quality checks on collected tenders."""
        logger.info(f"Performing quality checks on {len(tenders)} tenders...")
        
        quality_report = DataQualityChecker.generate_report(tenders)
        
        quality_score = quality_report.get("quality_score", 0)
        logger.info(f"Data quality score: {quality_score:.1f}%")
        
        if quality_report["invalid_tenders"] > 0:
            logger.warning(f"Found {quality_report['invalid_tenders']} invalid tenders")
            logger.warning(f"Quality issues: {quality_report['issue_distribution']}")
        
        return quality_report
    
    def _detect_duplicates(self, tenders):
        """Detect and report potential duplicates."""
        logger.info("Detecting potential duplicates...")
        
        duplicates = DuplicateDetector.find_potential_duplicates(tenders)
        
        if duplicates:
            logger.warning(f"Found {len(duplicates)} potential duplicate groups")
            for i, group in enumerate(duplicates, 1):
                logger.warning(f"Duplicate group {i}: {[t.tender_id for t in group]}")
        else:
            logger.info("No duplicates detected")
    
    def _save_metrics(self):
        """Save execution metrics to file and database."""
        try:
            self.metrics_collector.save_execution_metrics(self.execution_metrics)
            self.system_repo.insert_scraper_logs(self.execution_metrics)
            logger.info(f"Metrics saved for run {self.run_id}")
        except Exception as e:
            logger.error(f"Failed to save metrics: {e}")


def print_execution_summary(execution_metrics: ExecutionMetrics):
    """Print a formatted summary of execution."""
    metrics_dict = execution_metrics.to_dict()
    
    print("\n" + "="*70)
    print("TENDER EXTRACTION EXECUTION SUMMARY")
    print("="*70)
    print(f"Run ID: {metrics_dict['run_id']}")
    print(f"Duration: {metrics_dict['duration_seconds']:.2f} seconds")
    print()
    print("Summary:")
    print(f"  Total Portals: {metrics_dict['summary']['total_portals']}")
    print(f"  Successful: {metrics_dict['summary']['successful']}")
    print(f"  Partial: {metrics_dict['summary']['partial']}")
    print(f"  Failed: {metrics_dict['summary']['failed']}")
    print(f"  Overall Success Rate: {metrics_dict['summary']['overall_success_rate']:.1f}%")
    print()
    print("Data Collection:")
    print(f"  Tenders Found: {metrics_dict['data_collection']['tenders_found']}")
    print(f"  Tenders Valid: {metrics_dict['data_collection']['tenders_valid']}")
    print(f"  Tenders Added: {metrics_dict['data_collection']['tenders_added']}")
    print(f"  Tenders Updated: {metrics_dict['data_collection']['tenders_updated']}")
    print(f"  Data Quality Score: {metrics_dict['data_collection']['data_quality_score']:.1f}%")
    print()
    print("Portal Details:")
    for portal in metrics_dict['portal_details']:
        print(f"  {portal['portal']}:")
        print(f"    Status: {portal['status']}")
        print(f"    Tenders (Found/Valid/Added): {portal['tenders']['found']}/{portal['tenders']['valid']}/{portal['tenders']['added']}")
        print(f"    Pages: {portal['pages']}, Duration: {portal['duration_seconds']:.2f}s")
    print("="*70 + "\n")


def scheduled_job(portals=None):
    logger.info("=== SCHEDULED RUN STARTED ===")
    try:
        # Create a per-run log file
        run_log = LOGS_DIR / "runs" / f"{datetime.now().strftime('%Y-%m-%d_%H-%M-%S')}.log"
        run_log.parent.mkdir(exist_ok=True)
        handler = SafeRotatingFileHandler(run_log, maxBytes=10*1024*1024, backupCount=3, encoding='utf-8')
        formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
        handler.setFormatter(formatter)
        logger.addHandler(handler)
        
        system = AdvancedTenderExtractionSystem(portals=portals)
        system.run()
        
        # Print summary
        print_execution_summary(system.execution_metrics)
        
        logger.removeHandler(handler)
    except Exception as e:
        logger.error(f"Scheduled run failed: {e}", exc_info=True)
    finally:
        logger.info("=== SCHEDULED RUN FINISHED ===")


def run_daemon():
    logger.info("Daemon started. Waiting for 09:00 daily job...")
    while True:
        schedule.run_pending()
        time.sleep(30)


def main():
    """Main entry point."""
    parser = argparse.ArgumentParser(description="Tender Extraction System")
    parser.add_argument("--daemon", action="store_true", help="Run continuously using schedule")
    parser.add_argument("--run-now", action="store_true", help="Run immediately (can be combined with --daemon)")
    parser.add_argument("portals", nargs="*", help="Specific portal(s) to run (e.g. rajasthan)")
    args = parser.parse_args()

    schedule.every().day.at("09:00").do(scheduled_job)
    
    if args.daemon:
        if args.run_now:
            logger.info("Running initial job before daemonizing...")
            scheduled_job()
        run_daemon()
    else:
        scheduled_job(portals=args.portals)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        logger.warning("Extraction interrupted by user")
    except Exception as e:
        logger.critical(f"Fatal error: {e}", exc_info=True)
        raise
