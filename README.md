# TenderSathi — Government Procurement Intelligence & ERP Platform

**TenderSathi** is a full-stack Indian government eProcurement intelligence, multi-portal tender scraping, and role-based bid-management ERP platform. It extracts live tender notices from Central (CPPP) and 25+ State/UT eProcurement portals, stores normalized records in PostgreSQL, and surfaces real-time analytics, AI-assisted tender discovery, and bid-workflow tools in a Next.js workspace.

---

## Tech Stack

- **Backend**: Python 3.12+, FastAPI, Uvicorn, Pydantic v2, psycopg2, Pandas, APScheduler
- **Scraping Engine**: Playwright (Chromium), Requests, BeautifulSoup4, lxml (concurrent multi-portal extraction with incremental PostgreSQL upserts & fingerprint deduplication)
- **Database**: PostgreSQL 17 (default local port `5435`, managed via `scripts/start_db.py` or external Postgres)
- **Frontend**: Next.js 16.2 (Turbopack), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons, Recharts, TanStack React Table
- **AI Copilot**: OpenAI-compatible TarqaAI gateway (`POST /api/ai/chat`) with PostgreSQL fallback

---

## Project Structure

```text
tendersathi-main/
├── backend/
│   ├── app.py                   # FastAPI application entrypoint & router registration
│   ├── main.py                  # Concurrent multi-portal scraper runner (incremental DB upsert)
│   ├── scheduler.py             # Automated periodic scraping & retry scheduler
│   ├── portal_config.py         # Central & State/UT portal URLs and GePNIC configurations
│   ├── models.py                # Pydantic schemas & normalized Tender model
│   ├── dependencies.py          # Auth & DB dependency injection
│   ├── logger.py                # Structured file/console & performance loggers
│   ├── requirements.txt         # Python dependencies
│   ├── clients/                 # TarqaAI & external API clients
│   ├── database/                # DBManager, connection pooling & SQL migrations (001–014)
│   ├── repositories/            # TenderRepository (pagination, analytics, fingerprint upsert)
│   ├── routes/                  # FastAPI route modules (tenders, analytics, auth, ai, scrapers, erp, etc.)
│   ├── scrapers/                # Portal scrapers (India Central, Bihar, Gujarat, Chhattisgarh, GePNIC)
│   └── services/                # AI service, domain guard, intent & filter services
├── frontend/
│   ├── package.json             # Next.js 16 + React 19 workspace dependencies
│   └── src/
│       ├── app/                 # Next.js App Router pages & global styles
│       ├── components/          # Role-based dashboards (Client, Analyst, Admin), tables, charts, modals
│       └── lib/                 # API client (`api.ts`), constants, ERP state sync (`erpState.ts`)
├── scripts/
│   ├── start_db.py              # Auto-detects pg_ctl & starts local PostgreSQL on port 5435
│   ├── verify_db.py             # Verifies database connectivity & table counts
│   ├── validate_scrapers.py     # Validates scraper configurations
│   └── create_admin.py          # Creates an initial Admin user
├── run.py                       # CLI runner for `backend/main.py` (all portals)
├── run_api.py                   # Uvicorn runner for FastAPI (`127.0.0.1:8000`)
├── package.json                 # Monorepo scripts (`dev`, `dev:backend`, `dev:frontend`, `start:db`)
└── .env.example                 # Environment variable template
```

---

## Key Features & Role-Based Views

1. **Client Console (`Opportunity Intelligence Console`)**:
   - Live KPIs (Active Tenders, Closing This Week, Total Tender Value, Unique Departments), category & department charts, and searchable/filterable tender directory.
   - Save/bookmark tenders, track deadlines, manage company profile, upload verification documents, and chat with the AI Tender Assistant.
2. **Analyst Workspace**:
   - Review client dossiers, run compliance & risk evaluations, manage pre-bid queries, and perform competitor analysis.
3. **Admin Command Center**:
   - Monitor scraper runs & portal health, trigger manual scrapes, manage user directories, and inspect audit logs.

---

## Prerequisites

- **Python** `3.12+`
- **Node.js** `18+` (with `npm`)
- **PostgreSQL** `17` (installed locally for `scripts/start_db.py`, or a running PostgreSQL instance)
- **Playwright Chromium** (installed via `playwright install chromium`)

---

## Setup & Installation

### 1. Configure Environment Variables
Copy `.env.example` to `.env` and update values for your environment:

```bash
cp .env.example .env
```

Key variables in `.env.example`:
- **Database**: `TENDER_DB_TYPE`, `TENDER_PG_HOST`, `TENDER_PG_PORT` (`5435` for local `start_db.py`, `5432` for standard Postgres), `TENDER_PG_DB`, `TENDER_PG_USER`, `TENDER_PG_PASSWORD`
- **Scraper**: `TENDER_HEADLESS`, `DETAIL_FETCH_LIMIT`, `MAX_PAGES`, `REQUEST_TIMEOUT`, `TENDER_START_DATE`, `TARGET_RECORDS_PER_STATE`, `TARGET_RECORDS_INDIA_CENTRAL`, `FETCH_DETAIL_PAGES`
- **Auth & Email**: `JWT_SECRET`, `SCRAPE_TRIGGER_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`
- **AI Copilot**: `TARQAAI_API_KEY`, `TARQAAI_MODEL`, `TARQAAI_BASE_URL`
- **Frontend**: `NEXT_PUBLIC_API_URL` (default `http://localhost:8000/api`)

### 2. Install Dependencies

**Windows (PowerShell):**
```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.venv\Scripts\playwright.exe install chromium
npm install
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
playwright install chromium
npm install
```

---

## Running the Project

### Option A: Run Services Individually (Recommended on Windows)

1. **Start PostgreSQL (port `5435`):**
   ```powershell
   .venv\Scripts\python.exe scripts\start_db.py
   ```
2. **Start FastAPI Backend (`http://127.0.0.1:8000`):**
   ```powershell
   .venv\Scripts\python.exe run_api.py
   ```
3. **Start Next.js Frontend (`http://localhost:3000`):**
   ```powershell
   npm run dev --workspace=frontend
   ```
4. **Run the Multi-Portal Tender Scraper (populates live tenders into PostgreSQL):**
   ```powershell
   .venv\Scripts\python.exe run.py
   ```
5. **(Optional) Run the Background Scheduler:**
   ```powershell
   .venv\Scripts\python.exe backend\scheduler.py
   ```

### Option B: Run All Together (macOS / Linux / `python3` on PATH)
```bash
npm run dev
```
This runs `start:db`, `dev:backend`, `dev:frontend`, and `dev:scheduler` concurrently.

---

## API Overview

Interactive Swagger & ReDoc docs are available when the backend is running:
- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`

Main API route groups under `/api`:
- `/api/auth` — Registration, OTP verification, login, JWT session validation
- `/api/tenders` — Paginated active/expired tender search, filtering, sorting, and tender details
- `/api/analytics` — Live KPI aggregates, portal breakdowns, and category distributions
- `/api/scrapers` — Scraper status, run history, and manual trigger endpoints
- `/api/ai` — AI Tender Copilot chat (`POST /api/ai/chat`)
- `/api/erp`, `/api/prebid`, `/api/competitors`, `/api/client-requests`, `/api/billing`, `/api/profile`, `/api/cms`, `/api/support` — ERP workflows, bids, documents, and portal administration

---

## Verification & Checks

- **Verify Database Connection & Records:**
  ```powershell
  .venv\Scripts\python.exe scripts\verify_db.py
  ```
- **Validate Scraper Configuration:**
  ```powershell
  .venv\Scripts\python.exe scripts\validate_scrapers.py
  ```
- **Frontend TypeScript Check:**
  ```powershell
  cd frontend
  npx tsc --noEmit
  ```
