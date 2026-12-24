import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from database.db_manager import DBManager
from repositories.tender_repository import TenderRepository
from logger import setup_logger, perf_logger
from scrapers import SCRAPER_FACTORIES


def main():
    logger = setup_logger("TenderSystem.Main")
    logger.info("--- Starting Tender Extraction Process (Concurrent Mode) ---")
    start_time = time.time()

    # Initialize Database Manager
    db = DBManager()
    tender_repo = TenderRepository(db)
    
    # Remove/soft-delete expired tenders before/after syncing fresh ones
    try:
        removed = tender_repo.delete_expired_tenders()
        logger.info(f"Expired tenders cleaned up: {removed}")
    except Exception as e:
        logger.warning(f"Expired tender cleanup skipped due to error: {e}")

    logger.info("Fetching existing IDs from database for deduplication...")
    existing_ids = tender_repo.get_existing_ids()
    logger.info(f"Loaded {len(existing_ids)} existing tender IDs from database.")

    # List of scrapers to run
    scrapers = [f() for f in SCRAPER_FACTORIES]

    all_tenders = []
    total_inserted = 0
    total_failed = 0
    futures = {}

    # Run scrapers with limited concurrency to prevent session collisions/rate limiting
    with ThreadPoolExecutor(max_workers=2) as executor:
        for scraper in scrapers:
            # Set copy of existing ids to be thread safe
            scraper.existing_ids = existing_ids.copy()
            logger.info(f"Submitting {scraper.state_name} scraper to ThreadPoolExecutor...")
            
            # Start timer per scraper when submitted
            scraper._start_time_perf = time.time()
            future = executor.submit(scraper.extract_tenders)
            futures[future] = scraper

        for future in as_completed(futures):
            scraper = futures[future]
            try:
                tenders = future.result()
                duration = time.time() - scraper._start_time_perf
                all_tenders.extend(tenders)
                logger.info(f"Successfully collected {len(tenders)} tenders from {scraper.state_name}.")
                perf_logger.info(f"Scraper {scraper.state_name} completed in {duration:.2f} seconds. Collected {len(tenders)} records.")
                if tenders:
                    inserted, failed = tender_repo.upsert_tenders(tenders)
                    total_inserted += inserted
                    total_failed += failed
                    logger.info(f"Incremental upsert for {scraper.state_name}: {inserted} stored/updated, {failed} failed.")
            except Exception as e:
                logger.error(f"Error running scraper for {scraper.state_name}: {e}", exc_info=True)

    total_duration = time.time() - start_time
    logger.info(f"Total valid tenders collected across all states: {len(all_tenders)}")
    perf_logger.info(f"All scrapers completed in {total_duration:.2f} seconds. Total collected: {len(all_tenders)}")

    if all_tenders:
        logger.info(f"Upsert totals across all portals: {total_inserted} successfully stored/updated, {total_failed} failed.")
    else:
        logger.warning("No tenders collected in this run.")

    if hasattr(db, "export_pipeline_outputs"):
        logger.info("Triggering exports pipeline (CSV, JSON, and styled XLSX)...")
        try:
            db.export_pipeline_outputs()
            logger.info("Pipeline exports completed successfully.")
        except Exception as e:
            logger.error(f"Failed to generate pipeline exports: {e}", exc_info=True)

    logger.info("--- Tender Extraction Process Completed ---")


if __name__ == "__main__":
    main()
