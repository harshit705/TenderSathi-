# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

TenderSathi is a monorepo: a Python FastAPI backend that scrapes Indian government eProcurement portals and a Next.js frontend SPA with three role-based workspaces (Admin, Analyst, Client).

---

## Development Commands

### Setup
```bash
cp .env.example .env          # configure environment
source .venv/bin/activate     # activate Python virtualenv
npm run install:all            # installs both npm and pip deps
```

### Running (both services concurrently)
```bash
source .venv/bin/activate
npm run dev
```

### Running individually
```bash
# Backend API (port 8000)
python run_api.py

# Frontend only (port 3000)
npm run dev:frontend

# Run scraper pipeline (one-shot)
python run.py
```

### Verification
```bash
# Data quality check
python scripts/verify_data_quality.py

# TypeScript type check
cd frontend && npx tsc --noEmit
```

### API Documentation
`http://localhost:8000/docs` (Swagger UI)

---

## Architecture

### Backend (`backend/`)

**Entry points:**
- `app.py` — FastAPI application; mounts all routers under `/api` and exposes legacy compatibility routes at root level.
- `main.py` — Standalone scraper orchestrator; runs all scrapers concurrently via `ThreadPoolExecutor(max_workers=2)`.
- `run_api.py` / `run.py` — Root-level launchers that add `backend/` to `sys.path`.

**Dependency injection (`dependencies.py`):**
- `get_db()` — `@lru_cache` singleton `DBManager` (one connection pool per process). All routers share the same DB instance via FastAPI `Depends`.

**Database (`database/db_manager.py`):**
- PostgreSQL only, using a `ThreadedConnectionPool` (psycopg2). Connection config via `TENDER_PG_*` env vars.
- Business logic lives in `repositories/`, not `db_manager.py`.

**Scraper system (`backend/scrapers/`):**
- `BaseScraper` — Abstract base with rotating user agents, `requests.Session`, retry+backoff, Selenium fallback, and BeautifulSoup helpers.
- `GePNICScraper(BaseScraper)` — Unified adapter for all NIC GePNIC-platform state portals. Handles Playwright browser sessions, cookie sync, page fingerprinting, and health telemetry.
- State-specific scrapers (e.g. `rajasthan.py`, `delhi.py`) inherit from one of these two bases. Each exposes a single `extract_tenders() -> List[TenderData]` method.
- `gepnic_session.py` manages Playwright browser lifecycle for GePNIC portals.
- `detail_extractor.py` fetches and parses individual tender detail pages.

**Auth:** JWT via `python-jwt`. `utils/auth_utils.py` handles hashing/signing. `dependencies.py:get_current_user` is the FastAPI dependency for protected routes. The login endpoint at `POST /api/auth/login` uses OAuth2PasswordRequestForm (email sent as `username` field).

### Frontend (`frontend/`)

**Routing:** This is a single-page Next.js app — there is only one route (`app/page.tsx`). Navigation between views is done via the `activeTab` React state, not Next.js routing.

**Role-based rendering (`frontend/src/app/page.tsx`):**
- On login, role is locked as `"Admin"`, `"Analyst"`, or `"Client"`.
- `renderActiveView()` is a large switch statement keyed on `activeTab` + `role`. Each role has its own set of components under `components/views/{admin,analyst,client}/`.

**ERP state layer (`frontend/src/lib/erpState.ts`):**
- All workflow state (tender workflows, documents, audit logs, members, notifications, bids) is persisted to `localStorage` with a versioned envelope format: `{ version: 2, data: T }`.
- `getStoredItem` / `saveStoredItem` are the canonical read/write helpers; they validate every item against type predicates and auto-migrate v1 legacy data to v2.
- `useStorageSync` is a React hook for cross-tab state sync via the `storage` event.
- `STORAGE_KEYS` is the single source of truth for all localStorage key names.

**API client (`frontend/src/lib/api.ts`):**
- Thin fetch wrapper over the FastAPI backend. `BASE_URL` defaults to `http://localhost:8000/api` but is overridden by `NEXT_PUBLIC_API_URL`.

---

## Key Configuration

All backend behaviour is controlled via `.env` (see `.env.example`):

| Variable | Purpose | Default |
|---|---|---|
| `TENDER_DB_TYPE` | Database engine (`postgresql`) | `postgresql` |
| `TENDER_HEADLESS` | Run Playwright in headless mode | `true` |
| `TENDER_START_DATE` | Filter tenders published after this date | — |
| `TARGET_RECORDS_PER_STATE` | Scrape target per state portal | `350` |
| `FETCH_DETAIL_PAGES` | Fetch individual tender detail pages | `true` |
| `NEXT_PUBLIC_API_URL` | Backend URL used by Next.js | `http://localhost:8000/api` |

---

## Important Patterns

- **Adding a new scraper:** Subclass `BaseScraper` or `GePNICScraper`, implement `extract_tenders() -> List[TenderData]`, register it in `backend/scrapers/__init__.py`, and add an instance to the `scrapers` list in `main.py`.
- **Adding a new API route:** Create a router in `backend/routes/`, import and mount it in `app.py` under the `/api` prefix.
- **Adding a new frontend view:** Create a component in `components/views/{role}/`, import it in `app/page.tsx`, and add a case to the relevant role's switch block in `renderActiveView()`.
- **LocalStorage schema changes:** Increment the version check in `getStoredItem` and add a migration branch before the v1→v2 legacy path.
