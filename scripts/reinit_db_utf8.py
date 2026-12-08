"""
reinit_db_utf8.py — Utility script to stop the local PostgreSQL server,
delete the old WIN1252-encoded pg_data cluster, reinitialize it with UTF-8,
create the tendersathi database, and seed the default test users.

Usage (from project root):
    python scripts/reinit_db_utf8.py
"""
import os
import sys
import time
import shutil
import socket
import subprocess
from pathlib import Path

PORT = 5435
PG_DATA = "pg_data"
LOG_FILE = "postgres_run.log"

def is_db_running(host="127.0.0.1", port=PORT):
    try:
        with socket.create_connection((host, port), timeout=1):
            return True
    except OSError:
        return False

def find_pg_ctl():
    if sys.platform == "darwin":
        import glob
        for pg_path in glob.glob("/opt/homebrew/opt/postgresql*/bin/pg_ctl"):
            return pg_path

    pg_ctl = shutil.which("pg_ctl")
    if pg_ctl:
        return pg_ctl

    if sys.platform == "win32":
        default_parent = Path("C:/Program Files/PostgreSQL")
        if default_parent.exists():
            versions = []
            for item in default_parent.iterdir():
                if item.is_dir() and item.name.replace(".", "").isdigit():
                    try:
                        versions.append((float(item.name), item))
                    except ValueError:
                        pass
            versions.sort(reverse=True)
            for _, version_path in versions:
                candidate = version_path / "bin" / "pg_ctl.exe"
                if candidate.exists():
                    return str(candidate)
    return None

def main():
    print("=" * 60)
    print("REINITIALIZING LOCAL DATABASE CLUSTER IN UTF-8 MODE")
    print("=" * 60)

    pg_ctl_path = find_pg_ctl()
    if not pg_ctl_path:
        print("Error: 'pg_ctl' executable not found. Ensure PostgreSQL is installed and on your PATH.")
        sys.exit(1)

    # 1. Stop PostgreSQL if it's currently running
    if is_db_running():
        print("Stopping running PostgreSQL server...")
        stop_cmd = [pg_ctl_path, "stop", "-D", PG_DATA, "-m", "fast"]
        subprocess.run(stop_cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(2)
        
        # Force kill any lingering postgres processes on port 5435 if still running
        if is_db_running():
            print("Server still running. Force killing postgres processes...")
            if sys.platform == "win32":
                subprocess.run("taskkill /f /im postgres.exe", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                subprocess.run("killall -9 postgres", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            time.sleep(1)

    # Double check it is stopped
    if is_db_running():
        print("ERROR: Could not stop running PostgreSQL server. Please stop it manually and try again.")
        sys.exit(1)

    # 2. Delete the old pg_data directory
    if os.path.exists(PG_DATA):
        print(f"Deleting old data directory: {PG_DATA}...")
        try:
            shutil.rmtree(PG_DATA)
        except Exception as e:
            print(f"ERROR deleting {PG_DATA}: {e}. Make sure no other programs are accessing the folder.")
            sys.exit(1)

    # 3. Initialize a new database cluster with UTF-8 encoding
    print(f"Initializing database in {PG_DATA} with UTF-8 encoding...")
    initdb_path = pg_ctl_path.replace("pg_ctl", "initdb")
    if not os.path.exists(initdb_path):
        print(f"initdb not found at {initdb_path}. Aborting.")
        sys.exit(1)

    # Run initdb with UTF-8 encoding flag and superuser "postgres"
    try:
        subprocess.run([initdb_path, "-D", PG_DATA, "-E", "UTF8", "-U", "postgres"], check=True)
    except Exception as e:
        print(f"ERROR: initdb failed: {e}")
        sys.exit(1)

    # 4. Start the database server
    print(f"Starting PostgreSQL on port {PORT}...")
    creationflags = 0
    if sys.platform == "win32":
        creationflags = subprocess.CREATE_NEW_PROCESS_GROUP

    cmd = [
        pg_ctl_path,
        "start",
        "-D", PG_DATA,
        "-l", LOG_FILE,
        "-o", f"-p {PORT}"
    ]
    subprocess.Popen(
        cmd,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        stdin=subprocess.DEVNULL,
        creationflags=creationflags,
    )

    # Wait for PostgreSQL to start up
    print("Waiting for PostgreSQL to accept connections...")
    started = False
    for _ in range(30):
        time.sleep(0.5)
        if is_db_running():
            started = True
            print(f"PostgreSQL started successfully and is listening on port {PORT}.")
            break

    if not started:
        print(f"ERROR: PostgreSQL failed to start on port {PORT}.")
        sys.exit(1)

    # 5. Create 'tendersathi' database
    print("Creating database 'tendersathi' with UTF-8 encoding...")
    import psycopg2
    try:
        # Connect to default 'postgres' database
        conn = psycopg2.connect(
            host="127.0.0.1",
            port=PORT,
            dbname="postgres",
            user="postgres",
            password=""
        )
        conn.autocommit = True
        cur = conn.cursor()
        cur.execute("CREATE DATABASE tendersathi WITH ENCODING = 'UTF8'")
        cur.close()
        conn.close()
        print("Database 'tendersathi' created successfully!")
    except Exception as e:
        print(f"ERROR creating database: {e}")
        sys.exit(1)

    # 6. Apply migrations by initializing DBManager
    print("Applying database migrations...")
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
    from database.db_manager import DBManager
    try:
        db = DBManager()
        # Initializing the singleton DBManager automatically triggers migrations
        print("Migrations applied successfully!")
    except Exception as e:
        print(f"ERROR running migrations: {e}")
        sys.exit(1)

    print("\nDatabase cluster successfully reinitialized in UTF-8 mode!")

if __name__ == "__main__":
    main()
