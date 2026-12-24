"""
db_manager.py — PostgreSQL database wrapper.
Handles connection pooling and schema initialization.
Business logic has been moved to repositories.
"""
import os
import logging
from contextlib import contextmanager

logger = logging.getLogger("TenderSystem.DBManager")

from dotenv import load_dotenv
from pathlib import Path

# Load env variables if not already loaded
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(dotenv_path=BASE_DIR.parent / ".env")
load_dotenv(dotenv_path=BASE_DIR / ".env")

_DATABASE_URL = os.environ.get("DATABASE_URL")
_PG_HOST = os.environ.get("TENDER_PG_HOST", "127.0.0.1")
try:
    _PG_PORT = int(os.environ.get("TENDER_PG_PORT", 5432))
except ValueError:
    _PG_PORT = 5432
_PG_DB   = os.environ.get("TENDER_PG_DB", "tendersathi")
_PG_USER = os.environ.get("TENDER_PG_USER", "postgres")
_PG_PASS = os.environ.get("TENDER_PG_PASSWORD", "password")

def _make_pg_pool():
    import socket
    import time
    from urllib.parse import urlparse
    import psycopg2
    from psycopg2 import pool as pg_pool

    is_neon = ("neon.tech" in (_DATABASE_URL or "")) or ("neon.tech" in (_PG_HOST or ""))
    if is_neon:
        dsn = _DATABASE_URL or f"postgresql://{_PG_USER}:{_PG_PASS}@{_PG_HOST}:{_PG_PORT}/{_PG_DB}?sslmode=require"
        host = urlparse(dsn).hostname or _PG_HOST
        port = urlparse(dsn).port or 5432
        can_reach_5432 = False
        try:
            with socket.create_connection((host, port), timeout=2):
                can_reach_5432 = True
        except OSError:
            can_reach_5432 = False
        if not can_reach_5432:
            logger.info("Neon port 5432 unreachable locally; using Neon HTTPS (/sql) over port 443.")
            from database.neon_http import NeonHTTPSPool
            return NeonHTTPSPool(dsn)

    if _DATABASE_URL:
        kwargs = dict(dsn=_DATABASE_URL, connect_timeout=5)
    else:
        kwargs = dict(
            dbname=_PG_DB,
            user=_PG_USER,
            password=_PG_PASS,
            port=_PG_PORT,
            host=_PG_HOST,
            connect_timeout=5,
        )
    max_attempts = 2 if is_neon else 5
    for attempt in range(1, max_attempts + 1):
        try:
            p = pg_pool.ThreadedConnectionPool(minconn=1, maxconn=10, **kwargs)
            logger.info("Successfully established PostgreSQL connection pool.")
            return p
        except Exception as e:
            logger.warning(f"DB connect attempt {attempt}/{max_attempts} failed: {e}")
            if attempt < max_attempts:
                time.sleep(2 ** attempt)

    if is_neon:
        dsn = _DATABASE_URL or f"postgresql://{_PG_USER}:{_PG_PASS}@{_PG_HOST}:{_PG_PORT}/{_PG_DB}?sslmode=require"
        logger.info("Direct port 5432 unreachable; falling back to Neon HTTPS (/sql) over port 443...")
        from database.neon_http import NeonHTTPSPool
        return NeonHTTPSPool(dsn)

    raise RuntimeError("Could not connect to PostgreSQL after 5 attempts.")


import threading

_instance = None
_lock = threading.Lock()

class DBManager:
    def __new__(cls, *args, **kwargs):
        global _instance
        if _instance is None:
            with _lock:
                if _instance is None:
                    _instance = super().__new__(cls)
                    _instance._initialized = False
        return _instance

    def __init__(self):
        if not getattr(self, '_initialized', False):
            with _lock:
                if not getattr(self, '_initialized', False):
                    self.db_type = "postgresql"
                    self._pg_pool = _make_pg_pool()
                    self._pool_lock = threading.Lock()
                    self._init_db()
                    self._initialized = True

    def _rebuild_pool(self):
        """Tear down the dead pool and create a fresh one."""
        with self._pool_lock:
            try:
                self._pg_pool.closeall()
            except Exception:
                pass
            logger.info("Rebuilding PostgreSQL connection pool after disconnect...")
            self._pg_pool = _make_pg_pool()
            logger.info("PostgreSQL connection pool rebuilt successfully.")

    def _get_connection(self):
        try:
            conn = self._pg_pool.getconn()
            # Verify the connection is actually alive
            conn.cursor().execute("SELECT 1")
            return conn
        except Exception:
            # Pool is dead — rebuild and retry once
            logger.warning("Connection pool appears dead; attempting reconnect...")
            self._rebuild_pool()
            return self._pg_pool.getconn()

    def _release_connection(self, conn):
        try:
            self._pg_pool.putconn(conn)
        except Exception:
            pass

    @contextmanager
    def _connection(self):
        conn = self._get_connection()
        try:
            yield conn
            conn.commit()
        except Exception:
            try:
                conn.rollback()
            except Exception:
                pass
            raise
        finally:
            self._release_connection(conn)

    def _ph(self):
        return "%s"

    def _get_columns(self, conn, table_name: str) -> list:
        cur = conn.cursor()
        cur.execute(
            "SELECT column_name FROM information_schema.columns WHERE table_name = %s",
            (table_name,)
        )
        return [r[0] for r in cur.fetchall()]

    def _add_column(self, conn, table_name: str, col_name: str, col_type: str):
        try:
            conn.cursor().execute(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}")
            conn.commit()
            logger.info(f"Migrated: added column '{col_name}' to {table_name}.")
        except Exception:
            conn.rollback()

    def _init_db(self):
        self._run_migrations()

    def _run_migrations(self):
        """Runs version-controlled database migrations sequentially from backend/database/migrations/."""
        import hashlib
        migrations_dir = Path(__file__).resolve().parent / "migrations"
        if not migrations_dir.exists():
            logger.warning(f"Migrations directory not found at {migrations_dir}.")
            return

        # 1. Create migration_history table if it doesn't exist
        init_history_query = """
        CREATE TABLE IF NOT EXISTS migration_history (
            version INTEGER PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            checksum VARCHAR(64) NOT NULL
        )
        """
        try:
            with self._connection() as conn:
                cur = conn.cursor()
                cur.execute(init_history_query)
        except Exception as e:
            logger.critical(f"Failed to initialize migration_history table: {e}", exc_info=True)
            return

        # 2. Get list of migration files and sort them
        migration_files = sorted(migrations_dir.glob("*.sql"))
        
        # Get currently applied versions
        applied_migrations = {}
        try:
            with self._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT version, checksum FROM migration_history")
                applied_migrations = {row[0]: row[1] for row in cur.fetchall()}
        except Exception as e:
            logger.error(f"Error querying migration_history: {e}", exc_info=True)
            return

        for file_path in migration_files:
            filename = file_path.name
            parts = filename.split("_", 1)
            if len(parts) < 2 or not parts[0].isdigit():
                logger.warning(f"Invalid migration filename format: {filename}. Skipping.")
                continue
                
            version = int(parts[0])
            name = parts[1].replace(".sql", "").replace("_", " ").title()
            
            # Read content and compute SHA256 checksum
            with open(file_path, "r", encoding="utf-8") as f:
                sql_content = f.read()
                
            checksum = hashlib.sha256(sql_content.encode("utf-8")).hexdigest()
            
            if version in applied_migrations:
                stored_checksum = applied_migrations[version]
                if stored_checksum != checksum:
                    msg = (
                        f"CRITICAL: Migration checksum mismatch for version {version} ({filename}). "
                        f"Expected: {stored_checksum}, Got: {checksum}. Database state is unsafe!"
                    )
                    logger.critical(msg)
                    raise RuntimeError(msg)
                continue
                
            logger.info(f"Applying database migration {filename} (Version {version})...")
            try:
                with self._connection() as conn:
                    cur = conn.cursor()
                    cur.execute(sql_content)
                    cur.execute(
                        "INSERT INTO migration_history (version, name, checksum) VALUES (%s, %s, %s)",
                        (version, name, checksum)
                    )
                logger.info(f"Successfully applied database migration {filename}.")
            except Exception as e:
                logger.critical(f"FATAL: Migration {filename} failed: {e}", exc_info=True)
                raise

