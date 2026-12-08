# process_retries.py
# Processes pending retry attempts for failed scrapers from scraper_retry_queue.

import os
import sys
import logging
from datetime import datetime, timedelta

# Add backend directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database.db_manager import DBManager
from repositories.system_repository import SystemRepository
from repositories.tender_repository import TenderRepository
from scrapers import SCRAPER_FACTORIES
from utils.metrics import ScrapeStatus

logger = logging.getLogger("TenderSystem.RetryProcessor")

def process_pending_jobs():
    db = DBManager()
    system_repo = SystemRepository(db)
    tender_repo = TenderRepository(db)
    
    # 1. Fetch pending retries
    jobs = system_repo.get_pending_retries()
    if not jobs:
        return
        
    logger.info(f"RetryProcessor: Found {len(jobs)} pending retry jobs.")
    
    # Load all scraper classes mapped by their portal/state name
    scraper_map = {f().state_name: f for f in SCRAPER_FACTORIES}
    
    for job in jobs:
        job_id = job['id']
        portal = job['portal']
        run_id = job['run_id']
        attempt = job['attempt_number']
        
        logger.info(f"Processing retry job {job_id} for {portal} (Attempt {attempt})...")
        system_repo.update_retry_status(job_id, 'PROCESSING')
        
        scraper_factory = scraper_map.get(portal)
        if not scraper_factory:
            logger.error(f"No scraper factory found for portal '{portal}'. Marking job failed.")
            system_repo.update_retry_status(job_id, 'FAILED')
            continue
            
        scraper = scraper_factory()
        
        # Load existing IDs for deduplication
        try:
            scraper.existing_ids = tender_repo.get_existing_ids()
        except Exception as e:
            logger.error(f"Error loading existing IDs: {e}")
            system_repo.update_retry_status(job_id, 'PENDING') # revert to try later
            continue
            
        # Run scraper extraction
        start_time = datetime.now()
        system_repo.start_scraper_run(run_id, portal, start_time)
        
        try:
            tenders = scraper.extract_tenders()
            end_time = datetime.now()
            duration = (end_time - start_time).total_seconds()
            
            # Upsert scraped tenders
            inserted, failed_rows = 0, 0
            if tenders:
                for t in tenders:
                    t.data_source = 'live'
                    t.environment = 'production'
                    t.sync_run_id = run_id
                    t.created_by = 'retry_worker'
                inserted, failed_rows = tender_repo.upsert_tenders(tenders)
                
            # Log successful run history
            system_repo.update_scraper_run(
                run_id=run_id,
                portal=portal,
                completed_at=end_time,
                duration=duration,
                status='SUCCESS',
                records_scraped=len(tenders),
                records_inserted=inserted,
                records_updated=0,
                records_skipped=0,
                errors=None
            )
            
            # Mark retry job as completed
            system_repo.update_retry_status(job_id, 'COMPLETED')
            logger.info(f"Retry success for {portal}: {len(tenders)} tenders found, {inserted} inserted.")
            
        except Exception as e:
            end_time = datetime.now()
            duration = (end_time - start_time).total_seconds()
            logger.error(f"Retry attempt {attempt} failed for {portal}: {e}", exc_info=True)
            
            # Log failed run history
            system_repo.update_scraper_run(
                run_id=run_id,
                portal=portal,
                completed_at=end_time,
                duration=duration,
                status='FAILED',
                records_scraped=0,
                records_inserted=0,
                records_updated=0,
                records_skipped=0,
                errors=str(e)
            )
            
            # Schedule next retry or fail permanently
            if attempt >= 3:
                system_repo.update_retry_status(job_id, 'FAILED')
                logger.error(f"Retry limit (3) reached for {portal}. Job marked as FAILED.")
            else:
                next_attempt = 2 if attempt == 1 else 3
                delay_minutes = 30 if next_attempt == 2 else 120 # 30 min, then 2 hours
                next_run = datetime.now() + timedelta(minutes=delay_minutes)
                
                # Update status of current job to PENDING and set next run time
                # To do this safely, we delete the current job and enqueue a new retry job or update it
                # Let's directly enqueue the next attempt in database
                system_repo.update_retry_status(job_id, 'COMPLETED') # Mark current attempt done
                system_repo.add_to_retry_queue(
                    portal=portal,
                    run_id=run_id,
                    attempt_number=next_attempt,
                    next_attempt_at=next_run,
                    error_message=str(e)
                )

if __name__ == "__main__":
    from logger import setup_logger
    setup_logger("TenderSystem.RetryProcessor")
    process_pending_jobs()
