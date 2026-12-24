"""
scheduler.py - Auto-runs the tender extraction system every 4 hours.

Usage:
    python scheduler.py

This keeps running in the background and triggers main_advanced.py
every 4 hours automatically. Logs are written to logs/scheduler.log.
"""
import schedule
import time
import subprocess
import sys
import os
import signal
import socket
import psutil
from pathlib import Path
from datetime import datetime
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR.parent / ".env")
LOG_FILE = BASE_DIR / "logs" / "scheduler.log"
os.makedirs(BASE_DIR / "logs", exist_ok=True)

active_process = None


def log(msg: str):
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def is_pid_alive(pid: int) -> bool:
    try:
        p = psutil.Process(pid)
        return p.is_running() and p.status() != psutil.STATUS_ZOMBIE
    except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
        return False
    except Exception:
        return False


def cleanup_stale_locks():
    """Removes running.lock and scraper.lock if no active process is running."""
    lock_file = BASE_DIR / "running.lock"
    scraper_lock = BASE_DIR / "logs" / "scraper.lock"
    
    for lock in [lock_file, scraper_lock]:
        if lock.exists():
            try:
                content = lock.read_text().strip()
                pid = int(content) if content.isdigit() else None
                # If scheduler has active_process, keep lock
                if active_process is not None and active_process.pid == pid:
                    continue
                # Check if PID is alive
                if pid and is_pid_alive(pid):
                    log(f"SCHEDULER: Active process PID {pid} found holding {lock.name}.")
                    continue
                
                # Otherwise, lock is stale
                lock.unlink()
                log(f"SCHEDULER: Cleaned up stale lock file: {lock.name}")
            except Exception as e:
                log(f"SCHEDULER: Error cleaning lock {lock.name}: {e}")


def cleanup_lock_on_exit(signum, frame):
    log(f"SCHEDULER: Received termination signal ({signum}). Cleaning up...")
    global active_process
    if active_process is not None:
        log("SCHEDULER: Terminating active extraction subprocess...")
        try:
            active_process.terminate()
            active_process.wait(timeout=5)
        except Exception as e:
            log(f"SCHEDULER: Error terminating active process: {e}")
            try:
                active_process.kill()
            except:
                pass
    
    lock_file = BASE_DIR / "running.lock"
    if os.path.exists(lock_file):
        try:
            os.remove(lock_file)
            log("SCHEDULER: Removed running.lock.")
        except Exception as e:
            log(f"SCHEDULER: Error removing lock file on exit: {e}")

    scraper_lock = BASE_DIR / "logs" / "scraper.lock"
    if os.path.exists(scraper_lock):
        try:
            os.remove(scraper_lock)
            log("SCHEDULER: Removed scraper.lock.")
        except Exception as e:
            log(f"SCHEDULER: Error removing scraper.lock on exit: {e}")
            
    sys.exit(0)


# Register signal handlers for clean exit
signal.signal(signal.SIGINT, cleanup_lock_on_exit)
signal.signal(signal.SIGTERM, cleanup_lock_on_exit)


def is_db_reachable() -> bool:
    from urllib.parse import urlparse
    db_url = os.environ.get("DATABASE_URL", "")
    host = os.environ.get("TENDER_PG_HOST", "127.0.0.1")
    port = int(os.environ.get("TENDER_PG_PORT", 5432))
    if db_url:
        parsed = urlparse(db_url)
        host = parsed.hostname or host
        port = parsed.port or port
    try:
        with socket.create_connection((host, port), timeout=2):
            return True
    except OSError:
        # Neon PostgreSQL is reachable via HTTPS (/sql) on port 443 even if 5432 is blocked
        if "neon.tech" in host or "neon.tech" in db_url:
            try:
                with socket.create_connection((host, 443), timeout=2):
                    return True
            except OSError:
                return False
        return False


def ensure_db_running():
    if is_db_reachable():
        return
    if "neon.tech" in os.environ.get("DATABASE_URL", "") or "neon.tech" in os.environ.get("TENDER_PG_HOST", ""):
        log("SCHEDULER: Neon PostgreSQL is configured; skipping local start_db.py.")
        return
    log("SCHEDULER: PostgreSQL DB is not reachable. Attempting auto-start...")
    start_script = BASE_DIR.parent / "scripts" / "start_db.py"
    if start_script.exists():
        try:
            res = subprocess.run([sys.executable, str(start_script)], capture_output=True, text=True, timeout=30)
            if res.stdout:
                log(f"SCHEDULER: start_db.py output: {res.stdout.strip()}")
        except Exception as e:
            log(f"SCHEDULER: Error starting DB: {e}")


def run_extraction():
    global active_process
    cleanup_stale_locks()
    
    lock_file = BASE_DIR / "running.lock"
    if os.path.exists(lock_file):
        log("SCHEDULER: Already running (running.lock active). Exiting this run.")
        return

    ensure_db_running()

    log("=" * 60)
    log("SCHEDULER: Starting extraction run...")
    try:
        active_process = subprocess.Popen(
            [sys.executable, str(BASE_DIR / "main_advanced.py")],
            cwd=str(BASE_DIR),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace"
        )
        lock_file.write_text(str(active_process.pid))
        
        try:
            # Wait for the process with a 2-hour timeout
            stdout, stderr = active_process.communicate(timeout=7200)
            if active_process.returncode == 0:
                log("SCHEDULER: Run completed SUCCESSFULLY.")
            else:
                log(f"SCHEDULER: Run FAILED (exit code {active_process.returncode}).")
                if stderr:
                    log(f"STDERR: {stderr[-2000:]}")  # last 2000 chars
        except subprocess.TimeoutExpired:
            log("SCHEDULER: Run TIMED OUT after 2 hours. Killing process...")
            active_process.kill()
            active_process.communicate()
    except Exception as e:
        log(f"SCHEDULER: Unexpected error: {e}")
    finally:
        active_process = None
        cleanup_stale_locks()
    log("=" * 60)


if __name__ == "__main__":
    log("Tender Extraction Scheduler started.")
    log("Runs every 4 hours. Press Ctrl+C to stop.")

    # Clean up any leftover locks from previous crashed sessions
    cleanup_stale_locks()
    ensure_db_running()

    # Run once immediately on startup
    run_extraction()

    # Then schedule every 4 hours
    schedule.every(4).hours.do(run_extraction)

    try:
        while True:
            schedule.run_pending()
            
            # Process pending scraper retries every minute (only if DB is reachable)
            if is_db_reachable():
                try:
                    from database.db_manager import DBManager
                    from repositories.system_repository import SystemRepository
                    sys_repo = SystemRepository(DBManager())
                    sys_repo.update_scheduler_heartbeat(pid=os.getpid(), host=socket.gethostname(), status="HEALTHY")
                except Exception:
                    pass

                try:
                    from process_retries import process_pending_jobs
                    process_pending_jobs()
                except Exception as e:
                    log(f"SCHEDULER: Error running retry processor: {e}")
                
            time.sleep(60)  # check every minute
    except KeyboardInterrupt:
        log("SCHEDULER: Stopped by user (KeyboardInterrupt).")
        cleanup_lock_on_exit(signal.SIGINT, None)
