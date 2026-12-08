import os
import sys
import time
import shutil
import socket
import subprocess
from pathlib import Path

PORT = 5435

def is_db_running(host="127.0.0.1", port=PORT):
    try:
        with socket.create_connection((host, port), timeout=1):
            return True
    except OSError:
        return False

def find_pg_ctl():
    # 1. On macOS with Homebrew, libpq might shadow postgresql. Prioritize actual postgresql.
    if sys.platform == "darwin":
        import glob
        # Try to find postgresql@* or postgresql in /opt/homebrew/opt/
        for pg_path in glob.glob("/opt/homebrew/opt/postgresql*/bin/pg_ctl"):
            return pg_path

    # 2. Try finding in standard PATH
    pg_ctl = shutil.which("pg_ctl")
    if pg_ctl:
        return pg_ctl

    # 2. On Windows, search in default PostgreSQL installation directories
    if sys.platform == "win32":
        default_parent = Path("C:/Program Files/PostgreSQL")
        if default_parent.exists():
            versions = []
            for item in default_parent.iterdir():
                if item.is_dir() and item.name.isdigit():
                    versions.append((int(item.name), item))
            versions.sort(reverse=True)
            for _, version_path in versions:
                candidate = version_path / "bin" / "pg_ctl.exe"
                if candidate.exists():
                    return str(candidate)

    return None

def main():
    if is_db_running():
        print("PostgreSQL is already running on port 5435.")
        sys.exit(0)

    pg_ctl_path = find_pg_ctl()
    if not pg_ctl_path:
        print("Error: 'pg_ctl' executable not found.")
        if sys.platform == "win32":
            print("Please ensure PostgreSQL is installed in 'C:\\Program Files\\PostgreSQL' or 'pg_ctl' is added to your PATH environment variable.")
        else:
            print("Please ensure PostgreSQL is installed and 'pg_ctl' is added to your PATH environment variable.")
        sys.exit(1)

    print(f"Found 'pg_ctl' at: {pg_ctl_path}")

    pg_data = "pg_data"
    log_file = "postgres_run.log"

    if not os.path.exists(pg_data):
        print(f"Initializing database in {pg_data}...")
        initdb_path = pg_ctl_path.replace("pg_ctl", "initdb")
        if os.path.exists(initdb_path):
            subprocess.run([initdb_path, "-D", pg_data], check=True)
        else:
            print("initdb not found alongside pg_ctl. Please initialize manually.")
            sys.exit(1)

    cmd = [
        pg_ctl_path,
        "start",
        "-D", pg_data,
        "-l", log_file,
        "-o", f"-p {PORT}",
        # NOTE: No -w flag — we poll manually below.
        # pg_ctl is launched with CREATE_NEW_PROCESS_GROUP so that postgres
        # survives Ctrl+C sent to the npm/terminal process group.
    ]

    print(f"Starting PostgreSQL on port {PORT}...")

    try:
        # CREATE_NEW_PROCESS_GROUP isolates postgres from the terminal's
        # Ctrl+C signal — this is the key flag that keeps postgres alive
        # when the user stops `npm run dev`.
        creationflags = 0
        if sys.platform == "win32":
            creationflags = subprocess.CREATE_NEW_PROCESS_GROUP

        subprocess.Popen(
            cmd,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            stdin=subprocess.DEVNULL,
            creationflags=creationflags,
        )

        # Poll until PostgreSQL is actually accepting connections
        print("Waiting for PostgreSQL to accept connections...")
        for attempt in range(30):   # up to 15 seconds
            time.sleep(0.5)
            if is_db_running():
                print(f"PostgreSQL started successfully and is listening on port {PORT}.")
                sys.exit(0)

        # If still not up, print log tail for diagnosis
        print(f"ERROR: PostgreSQL did not accept connections on port {PORT} after 15 seconds.")
        print("Last lines from postgres_run.log:")
        try:
            with open(log_file, "r", encoding="utf-8", errors="replace") as f:
                lines = f.readlines()
                for line in lines[-15:]:
                    print(" ", line.rstrip())
        except Exception:
            pass
        sys.exit(1)

    except Exception as e:
        print(f"Error executing command: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
