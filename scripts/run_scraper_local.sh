#!/usr/bin/env bash
# Runs the tender scraper locally, connecting to Cloud SQL via Auth Proxy.
# Usage: ./scripts/run_scraper_local.sh
# Cron (every 6 hours): 0 */6 * * * /path/to/tendersathi-main/scripts/run_scraper_local.sh >> /tmp/tendersathi_scraper.log 2>&1

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND_DIR="$REPO_ROOT/backend"
ENV_FILE="$BACKEND_DIR/.env.local"

LOG_DIR="$BACKEND_DIR/logs"

mkdir -p "$LOG_DIR"

# ── 1. Load env ────────────────────────────────────────────────────────────────
if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: $ENV_FILE not found. Copy it and fill in your DB credentials." >&2
  exit 1
fi
set -o allexport
source "$ENV_FILE"
set +o allexport


# ── 2. Run scraper ─────────────────────────────────────────────────────────────
echo "Starting scraper at $(date '+%Y-%m-%d %H:%M:%S')..."
cd "$BACKEND_DIR"

# Activate virtualenv if present
if [[ -f "$REPO_ROOT/.venv/bin/activate" ]]; then
  source "$REPO_ROOT/.venv/bin/activate"
elif [[ -f "$BACKEND_DIR/.venv/bin/activate" ]]; then
  source "$BACKEND_DIR/.venv/bin/activate"
fi

# Ensure psycopg2 is available
if ! python -c "import psycopg2" 2>/dev/null; then
  echo "Installing psycopg2-binary..."
  pip install --quiet psycopg2-binary
fi

# Ensure Playwright browser is installed
if ! python -c "
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    p.chromium.executable_path
" 2>/dev/null; then
  echo "Installing Playwright Chromium browser..."
  playwright install chromium
fi

python main_advanced.py "$@"
SCRAPER_EXIT=$?



echo "Done at $(date '+%Y-%m-%d %H:%M:%S') (exit code: $SCRAPER_EXIT)"
exit $SCRAPER_EXIT
