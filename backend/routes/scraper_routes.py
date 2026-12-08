"""
scraper_routes.py — FastAPI routes for scraper health monitoring and run orchestration.
"""
import threading
import psutil
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from fastapi.responses import JSONResponse
from datetime import datetime, timezone, timedelta
from typing import List, Optional

_IST = timezone(timedelta(hours=5, minutes=30))

def _now_ist() -> datetime:
    return datetime.now(_IST)

from schemas.tender_schema import StandardResponse
from repositories.tender_repository import TenderRepository
from repositories.system_repository import SystemRepository
from dependencies import get_repository, get_system_repository, require_admin_or_scrape_secret
from config.constants import TOTAL_PORTALS
from config import LOGS_DIR

router = APIRouter(prefix="/scrapers", tags=["Scraper Orchestration"])

# Simple memory state tracker for the currently running background scraper process
active_run_state = {
    "is_running": False,
    "last_run_time": None,
    "last_run_status": "Idle",
    "last_run_message": "System ready. Click trigger to begin portal scraping.",
    "portal_progress": {}
}
_state_lock = threading.Lock()

# Cancellation token for the currently running scrape
_cancel_event = threading.Event()


def _get_active_scraper_details() -> tuple[bool, Optional[int]]:
    """
    Checks if a scraper run is actively running in the OS.
    Reads PID from backend/logs/scraper.lock.
    Returns (is_active, active_pid).
    """
    lock_file = LOGS_DIR / "scraper.lock"
    if lock_file.exists():
        try:
            content = lock_file.read_text().strip()
            if content.isdigit():
                pid = int(content)
                if psutil.pid_exists(pid):
                    try:
                        p = psutil.Process(pid)
                        if p.is_running() and p.status() != psutil.STATUS_ZOMBIE:
                            return True, pid
                    except (psutil.NoSuchProcess, psutil.AccessDenied):
                        pass
        except Exception:
            pass
    return False, None


def execute_scrape_in_background(skip_portals: set = None):
    """Asynchronous scraper execution pipeline. Skips portals already completed."""
    global active_run_state, _cancel_event

    # Reset cancel flag for this run
    _cancel_event.clear()

    with _state_lock:
        active_run_state["is_running"] = True
        active_run_state["last_run_time"] = _now_ist().isoformat()
        active_run_state["last_run_status"] = "Processing"
        if skip_portals:
            active_run_state["last_run_message"] = f"Resuming — skipping {len(skip_portals)} already-completed portal(s)..."
        else:
            active_run_state["last_run_message"] = "Scrapers actively parsing government portals..."
        # Preserve progress for already-done portals so UI still shows them
        existing_progress = active_run_state.get("portal_progress", {})
        preserved = {k: v for k, v in existing_progress.items() if k in (skip_portals or set())}
        active_run_state["portal_progress"] = preserved

    def _on_scraper_done(state_name: str, count: int, succeeded: bool) -> None:
        with _state_lock:
            active_run_state["portal_progress"][state_name] = {
                "status": "done" if succeeded else "failed",
                "tenders": count,
                "completed_at": _now_ist().isoformat(),
            }

    try:
        from main_advanced import AdvancedTenderExtractionSystem
        system = AdvancedTenderExtractionSystem(
            progress_callback=_on_scraper_done,
            cancel_event=_cancel_event,
            skip_portals=skip_portals or set(),
        )
        system.run()
        with _state_lock:
            if _cancel_event.is_set():
                active_run_state["last_run_status"] = "Cancelled"
                active_run_state["last_run_message"] = "Run cancelled — a newer scrape was triggered."
            else:
                active_run_state["last_run_status"] = "Completed"
                active_run_state["last_run_message"] = f"Tenders compiled successfully at {_now_ist().strftime('%H:%M:%S')} IST."
    except Exception as e:
        with _state_lock:
            active_run_state["last_run_status"] = "Failed"
            active_run_state["last_run_message"] = f"Execution failed: {str(e)}"
    finally:
        with _state_lock:
            active_run_state["is_running"] = False


@router.get("/status", response_model=StandardResponse)
async def get_scraper_status(system_repo: SystemRepository = Depends(get_system_repository)):
    """
    Returns scraper monitoring stats: running status, failed rows logs, and portal health metrics.
    """
    try:
        latest_runs = system_repo.get_latest_scraper_runs()
        
        # Map scraper_runs to the expected scraper_logs format for frontend backward compatibility
        history = []
        for run in latest_runs:
            history.append({
                "portal_name": run["portal"],
                "status": run["status"],
                "run_time": run["started_at"].strftime("%Y-%m-%d %H:%M:%S") if run["started_at"] else None,
                "records_found": run["records_scraped"],
                "records_upserted": run["records_inserted"],
                "failed_rows": max(0, run["records_scraped"] - run["records_inserted"] - run["records_updated"]),
                "duration_seconds": run["duration"] or 0.0,
                "error_message": run["errors"]
            })

        # Build human-readable summary from history
        total_portals = len(history)
        successful = sum(1 for h in history if h.get("status", "").upper() == "SUCCESS")
        total_tenders = sum(h.get("records_upserted", 0) for h in history)
        total_failed_rows = sum(h.get("failed_rows", 0) for h in history)
        avg_duration = (
            round(sum(h.get("duration_seconds", 0) for h in history) / total_portals, 1)
            if total_portals else 0
        )
        success_rate = round((successful / total_portals) * 100) if total_portals else 100

        # Current run elapsed time
        elapsed = None
        current = dict(active_run_state)

        # Check active scraper process
        system_active, active_pid = _get_active_scraper_details()
        if system_active:
            current["is_running"] = True
            current["last_run_status"] = "Processing"
            current["last_run_message"] = f"Scrapers actively parsing government portals (PID {active_pid})."

            # Find the active run in the database if available
            active_run_id = None
            active_run_start = None
            if latest_runs:
                try:
                    # Find the newest run among those that are RUNNING or have recently started
                    running_runs = [r for r in latest_runs if r.get("status", "").upper() == "RUNNING"]
                    if running_runs:
                        latest_run = max(running_runs, key=lambda x: x["started_at"] if x["started_at"] else datetime.min)
                    else:
                        latest_run = max(latest_runs, key=lambda x: x["started_at"] if x["started_at"] else datetime.min)

                    if latest_run.get("started_at"):
                        active_run_id = latest_run["run_id"]
                        active_run_start = latest_run["started_at"]
                except Exception:
                    pass

            if active_run_start:
                try:
                    if isinstance(active_run_start, datetime):
                        current["last_run_time"] = active_run_start.isoformat()
                    else:
                        current["last_run_time"] = str(active_run_start)
                except Exception:
                    pass

            # Reconstruct portal progress from DB
            progress = {}
            if latest_runs and active_run_id:
                for r in latest_runs:
                    if r["run_id"] == active_run_id:
                        p_status = r["status"].upper()
                        # Map project's existing statuses accurately
                        mapped_status = "running"
                        if p_status == "SUCCESS":
                            mapped_status = "done"
                        elif p_status == "FAILED":
                            mapped_status = "failed"
                        
                        progress[r["portal"]] = {
                            "status": mapped_status,
                            "tenders": r["records_inserted"] or 0,
                            "completed_at": r["completed_at"].isoformat() if r["completed_at"] else None
                        }
            current["portal_progress"] = progress

        if current["is_running"] and current["last_run_time"]:
            try:
                started = datetime.fromisoformat(current["last_run_time"])
                if started.tzinfo is not None:
                    now_compare = _now_ist()
                else:
                    now_compare = datetime.now()
                elapsed_s = int((now_compare - started).total_seconds())
                elapsed = f"{elapsed_s // 60}m {elapsed_s % 60}s"
            except Exception:
                pass

        # Per-portal live progress summary
        progress = current.get("portal_progress", {})
        portals_done = sum(1 for v in progress.values() if v["status"] == "done")
        portals_failed = sum(1 for v in progress.values() if v["status"] == "failed")
        tenders_so_far = sum(v.get("tenders", 0) for v in progress.values())

        response_data = {
            "history": history,
            "current": current,
            "run": {
                "status": current["last_run_status"],
                "is_running": current["is_running"],
                "started_at_ist": current["last_run_time"],
                "elapsed": elapsed,
                "message": current["last_run_message"],
            },
            "live_progress": {
                "portals_done": portals_done,
                "portals_failed": portals_failed,
                "portals_remaining": max(0, TOTAL_PORTALS - portals_done - portals_failed),
                "tenders_flushed_so_far": tenders_so_far,
                "portals": {
                    name: {
                        "status": v["status"],
                        "tenders": v["tenders"],
                        "completed_at_ist": v.get("completed_at"),
                    }
                    for name, v in progress.items()
                },
            },
            "last_run_summary": {
                "total_portals": total_portals,
                "successful_portals": successful,
                "failed_portals": total_portals - successful,
                "success_rate_pct": success_rate,
                "total_tenders_ingested": total_tenders,
                "total_failed_rows": total_failed_rows,
                "avg_duration_seconds": avg_duration,
            },
            "portal_logs": [
                {
                    "portal": h["portal_name"],
                    "status": h["status"],
                    "run_time_ist": h["run_time"],
                    "tenders_on_portal": h["records_found"],
                    "tenders_new": h["records_upserted"],
                    "tenders_duplicate": max(0, h.get("records_found", 0) - h.get("records_upserted", 0)),
                    "failed_rows": h["failed_rows"],
                    "duration_s": round(h["duration_seconds"], 1),
                    "error": h["error_message"],
                }
                for h in history
            ],
        }

        return StandardResponse(
            success=True,
            message="Scraper monitoring stats retrieved successfully",
            data=response_data
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=StandardResponse(
                success=False,
                message=f"Failed to load scraper monitoring stats: {str(e)}",
                data=None
            ).model_dump()
        )


@router.get("/health", response_model=StandardResponse)
async def get_scrapers_health(system_repo: SystemRepository = Depends(get_system_repository)):
    """
    Returns dynamic health indicators for all scrapers.
    Healthy: SUCCESS status, success rate >= 95%, run within 24 hours.
    Degraded: SUCCESS status, success rate < 95% OR last run was 24-48 hours ago.
    Unhealthy: FAILED status, OR last run > 48 hours ago, OR no runs recorded.
    """
    try:
        latest_runs = system_repo.get_latest_scraper_runs()
        runs_map = {r['portal']: r for r in latest_runs}
        
        from config.constants import SCRAPER_STATES
        health_data = []
        now = datetime.now()
        
        for state in SCRAPER_STATES:
            run = runs_map.get(state)
            if not run:
                health_data.append({
                    "portal": state,
                    "status": "UNHEALTHY",
                    "reason": "No execution runs recorded",
                    "last_run": None,
                    "records": 0,
                    "duration": 0.0,
                    "success_rate": 0.0
                })
                continue
                
            started_at = run['started_at']
            success_rate = 100.0
            if run['records_scraped'] > 0:
                success_rate = round((run['records_inserted'] / run['records_scraped']) * 100.0, 1)
                
            elapsed = now - started_at
            hours_elapsed = elapsed.total_seconds() / 3600.0
            
            # Health determination logic
            status = "HEALTHY"
            reason = "Scraper is running normally"
            
            if run['status'].upper() == "FAILED":
                status = "UNHEALTHY"
                reason = f"Last run failed: {run['errors'] or 'Unknown error'}"
            elif hours_elapsed > 48.0:
                status = "UNHEALTHY"
                reason = f"Last run was {round(hours_elapsed / 24.0, 1)} days ago (stale)"
            elif success_rate < 95.0 or hours_elapsed > 24.0:
                status = "DEGRADED"
                if success_rate < 95.0:
                    reason = f"Low success rate: {success_rate}%"
                else:
                    reason = f"Last run was {round(hours_elapsed, 1)} hours ago"
                    
            health_data.append({
                "portal": state,
                "status": status,
                "reason": reason,
                "last_run": started_at.strftime("%Y-%m-%d %H:%M:%S"),
                "records": run['records_inserted'],
                "duration": round(run['duration'] or 0.0, 1),
                "success_rate": success_rate
            })
            
        return StandardResponse(
            success=True,
            message="Portal health stats retrieved successfully",
            data=health_data
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=StandardResponse(
                success=False,
                message=f"Failed to load scraper health stats: {str(e)}",
                data=None
            ).model_dump()
        )


@router.post("/scrape", response_model=StandardResponse)
async def trigger_scrape_job(
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(require_admin_or_scrape_secret)
):
    """
    Triggers concurrent background scraping. If already running, returns 409 Conflict.

    Accepts either an admin JWT or a static `X-Scrape-Secret` header (SCRAPE_TRIGGER_SECRET
    env var) so an external cron job can trigger this without holding a refreshable token.
    """
    global active_run_state
    
    # Check active scraper process synchronously
    system_active, active_pid = _get_active_scraper_details()
    if system_active:
        return JSONResponse(
            status_code=409,
            content={
                "success": False,
                "message": f"A scraper run is already active in the background (PID: {active_pid}). Cannot start another run.",
                "data": {"pid": active_pid},
                "pagination": None
            }
        )

    # Reset active_run_state and launch background task
    with _state_lock:
        active_run_state["is_running"] = True
        active_run_state["last_run_time"] = _now_ist().isoformat()
        active_run_state["last_run_status"] = "Processing"
        active_run_state["last_run_message"] = "Scrapers actively parsing government portals..."
        active_run_state["portal_progress"] = {}

    background_tasks.add_task(execute_scrape_in_background)
    return StandardResponse(
        success=True,
        message="Scraping pipeline successfully triggered in background.",
        data=active_run_state
    )


@router.post("/import-bulk", response_model=StandardResponse)
async def import_bulk_tenders(
    tenders_data: List[dict],
    repo: TenderRepository = Depends(get_repository)
):
    """
    Imports tenders scraped locally into the database.
    """
    from models import TenderData
    from typing import List
    import logging
    logger = logging.getLogger("TenderSystem.ScraperImport")
    try:
        tenders_list = []
        for t in tenders_data:
            try:
                # convert date strings/types automatically via Pydantic
                t_model = TenderData(**t)
                tenders_list.append(t_model)
            except Exception as e:
                logger.warning(f"Error parsing tender during import: {e}")
        
        if not tenders_list:
            return StandardResponse(
                success=True,
                message="No valid tenders to import.",
                data={"upserted": 0, "failed": len(tenders_data)}
            )
            
        inserted, failed = repo.upsert_tenders(tenders_list)
        return StandardResponse(
            success=True,
            message=f"Successfully imported {inserted} tenders. {failed} failed.",
            data={"upserted": inserted, "failed": failed}
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=StandardResponse(
                success=False,
                message=f"Bulk import failed: {str(e)}",
                data=None
            ).model_dump()
        )


@router.post("/import-logs", response_model=StandardResponse)
async def import_scraper_logs(
    logs_data: List[dict],
    repo: TenderRepository = Depends(get_repository)
):
    """
    Imports scraper logs generated locally.
    """
    try:
        query = """
            INSERT INTO scraper_logs (
                run_id, portal_name, status, run_time, records_found, records_upserted, failed_rows, duration_seconds, error_message
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        data = [
            (
                l.get("run_id"), l.get("portal_name"), l.get("status"), l.get("run_time"),
                l.get("records_found", 0), l.get("records_upserted", 0), l.get("failed_rows", 0),
                l.get("duration_seconds", 0.0), l.get("error_message")
            )
            for l in logs_data
        ]
        with repo.db._connection() as conn:
            conn.cursor().executemany(query, data)
        return StandardResponse(
            success=True,
            message=f"Successfully imported {len(logs_data)} logs.",
            data=None
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=StandardResponse(
                success=False,
                message=f"Failed to import scraper logs: {str(e)}",
                data=None
            ).model_dump()
        )

@router.get("/health-telemetry", response_model=StandardResponse)
async def get_health_telemetry(system_repo: SystemRepository = Depends(get_system_repository)):
    """
    Returns enterprise health telemetry for all portals and scheduler heartbeat status.
    """
    try:
        portal_telemetry = []
        scheduler_heartbeat = None
        
        with system_repo.db._connection() as conn:
            cur = conn.cursor()
            cur.execute("""
                SELECT portal_name, current_status, last_successful_run, last_failure,
                       last_successful_record_count, portal_response_time_ms, failure_reason, updated_at
                FROM portal_health
                ORDER BY portal_name ASC
            """)
            cols = ['portal_name', 'current_status', 'last_successful_run', 'last_failure', 'last_successful_record_count', 'portal_response_time_ms', 'failure_reason', 'updated_at']
            portal_telemetry = [
                {
                    k: (v.strftime("%Y-%m-%d %H:%M:%S") if isinstance(v, datetime) else v)
                    for k, v in dict(zip(cols, row)).items()
                }
                for row in cur.fetchall()
            ]

            cur.execute("SELECT pid, host, last_run, next_run, status, updated_at FROM scheduler_status WHERE id = 1")
            row = cur.fetchone()
            if row:
                s_cols = ['pid', 'host', 'last_run', 'next_run', 'status', 'updated_at']
                scheduler_heartbeat = {
                    k: (v.strftime("%Y-%m-%d %H:%M:%S") if isinstance(v, datetime) else v)
                    for k, v in dict(zip(s_cols, row)).items()
                }

        return StandardResponse(
            success=True,
            message="Health telemetry retrieved successfully.",
            data={
                "scheduler_heartbeat": scheduler_heartbeat,
                "portal_telemetry": portal_telemetry
            }
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=StandardResponse(
                success=False,
                message=f"Error fetching health telemetry: {str(e)}",
                data=None
            ).model_dump()
        )
