# 🏛️ TenderSathi - Government Procurement Intelligence Platform

**TenderSathi** is an enterprise-grade role-based ERP and scraper dashboard designed to aggregate, review, and manage Indian government eProcurement tenders across 10+ state and central portals.

---

## ⚙️ Tech Stack

*   **Backend:** FastAPI 3.x, Python 3.12+, Pydantic v2 (Validation), PostgreSQL, Playwright & BeautifulSoup4 (Web Scrapes).
*   **Frontend:** Next.js (Turbopack), TypeScript, Tailwind CSS, Lucide Icons, Recharts (Analytics).
*   **State Management:** LocalStorage-persisted shared ERP State Sync (`erpState.ts`).

---

## 👥 Role-Based Workflow System

The platform is strictly segregated into three core organizational views:

1.  **Client Dashboard:**
    *   Search and filter matched tenders.
    *   Invite team members (Viewer, Editor, Bid Manager, Manager).
    *   Upload verification dossiers (GST, PAN, MSME).
    *   Manage bid lifecycles (Draft, Submitted, Under Evaluation, Qualified, Awarded, Rejected).
2.  **Analyst Workspace:**
    *   Review unassigned client dossiers (GST, PAN, MSME) and Approve/Reject/Request Reupload.
    *   Perform compliance checks, risk assessments, and draft tender reports.
3.  **Admin Command Center:**
    *   Monitor government scraper status pipelines and trigger manual sync sweeps.
    *   Manage user directories and workload assignments.
    *   View read-only audit log histories of Analyst document verification actions.

---

## 🚀 Quick Start

### 1. Prerequisites
Ensure you have **Python 3.12+**, **Node.js 18+**, and **Git** installed on your system.

### 2. Setup & Installation
```bash
# Copy env template and customize it
cp .env.example .env

# Create and set up the Python virtual environment
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

# Install Node and python dependencies
npm run install:all
```

### 3. Run the Application
To run both the backend API server and Next.js frontend concurrently, ensure your virtual environment is activated in your terminal session:
```bash
# Activate the virtual environment
source .venv/bin/activate

# Start both frontend and backend dev servers
npm run dev
```

Alternatively, you can run components independently:

* **Backend Only:**
  ```bash
  source .venv/bin/activate
  python run_api.py
  ```
* **Frontend Only:**
  ```bash
  npm run dev --workspace=frontend
  ```

---

## 📡 Essential Core Endpoints

*   **Interactive API Docs:** `http://localhost:8000/docs` (Swagger UI) or `/redoc`
*   `GET /api/tenders` - Paginated lists of active government tenders.
*   `GET /api/tenders/{tender_id}` - Detailed metadata and similar suggestions.
*   `GET /api/analytics` - System aggregation counts, category splits, and state breakdowns.
*   `GET /api/scrapers/status` - Live scraper uptime, record statistics, and execution states.

---

## 🧪 Verification & Health Checks

Verify backend database data quality:
```bash
python scripts/verify_data_quality.py
```

Run TypeScript compiler type checks:
```bash
cd frontend
npx tsc --noEmit
```
