"""
config.py — Central configuration for TenderProject.
Sets up directories, date limits, scraper configurations, and rotating User-Agents.
"""
import os
from pathlib import Path
from datetime import date, timedelta

# Base Directories
BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from .env in the workspace root or backend dir
from dotenv import load_dotenv
load_dotenv(dotenv_path=BASE_DIR.parent / ".env")
load_dotenv(dotenv_path=BASE_DIR / ".env")
load_dotenv(dotenv_path=BASE_DIR / ".env.local")

# New directories as requested by user
SCRAPERS_DIR = BASE_DIR / "scrapers"
EXPORTS_DIR = BASE_DIR / "exports"
OUTPUT_DIR = BASE_DIR / "output"  # legacy path; same monthly CSV is mirrored here
LOGS_DIR = BASE_DIR / "logs"
UTILS_DIR = BASE_DIR / "utils"
FAILED_DIR = BASE_DIR / "failed"

# Ensure all directories exist
for folder in [SCRAPERS_DIR, EXPORTS_DIR, OUTPUT_DIR, LOGS_DIR, UTILS_DIR, FAILED_DIR]:
    os.makedirs(folder, exist_ok=True)

# Database directory setup (legacy)
os.makedirs(BASE_DIR / "database", exist_ok=True)

# Scraper date filter - fetch starting from configured ISO date (defaults to 90 days ago)
_default_start = (date.today() - timedelta(days=90)).isoformat()
start_date_str = os.environ.get("TENDER_START_DATE", _default_start)
try:
    START_DATE = date.fromisoformat(start_date_str)
except ValueError:
    START_DATE = date.today() - timedelta(days=90)

# Target counts per portal
TARGET_RECORDS_PER_STATE = int(os.environ.get("TARGET_RECORDS_PER_STATE", "350"))
TARGET_RECORDS_INDIA_CENTRAL = int(os.environ.get("TARGET_RECORDS_INDIA_CENTRAL", "1000"))

# Limiters
FETCH_DETAIL_PAGES = os.environ.get("FETCH_DETAIL_PAGES", "true").lower() in ("1", "true", "yes")
DETAIL_FETCH_LIMIT = int(os.environ.get("DETAIL_FETCH_LIMIT", "500"))  # maximum detail requests per run
MAX_PAGES = int(os.environ.get("MAX_PAGES", "30"))             # maximum pages to paginate per portal
EXPIRED_TENDER_STOP_THRESHOLD = int(os.environ.get("EXPIRED_TENDER_STOP_THRESHOLD", "20"))  # stop if this many expired tenders seen
FORCE_RESCRAPE = os.environ.get("FORCE_RESCRAPE", "false").strip().lower() in ("1", "true", "yes")
REQUEST_TIMEOUT = int(os.environ.get("REQUEST_TIMEOUT", "30"))      # in seconds

# Rotating User Agents to avoid IP / bot blocks
USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Edge/124.0.0.0 Safari/537.36"
]

# Playwright / Headless settings
HEADLESS_BROWSER = os.environ.get("TENDER_HEADLESS", "true").strip().lower() in ("1", "true", "yes")
