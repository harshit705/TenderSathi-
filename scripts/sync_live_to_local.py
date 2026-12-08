import os
import sys
import shutil
import subprocess
import requests
import psycopg2
from psycopg2.extras import execute_values
from datetime import datetime, timedelta
from pathlib import Path

# List of all scraper states to check missing states
SCRAPER_STATES = [
    "Rajasthan", "Gujarat", "Haryana", "Uttar Pradesh", "Madhya Pradesh",
    "West Bengal", "Maharashtra", "Delhi", "Assam", "India Central",
    "Bihar", "Kerala", "Odisha", "Chhattisgarh", "Jharkhand",
    "Himachal Pradesh", "Jammu & Kashmir", "Goa", "Arunachal Pradesh", "Tamil Nadu",
    "Punjab", "Uttarakhand", "Sikkim", "Tripura", "Meghalaya",
    "Manipur", "Mizoram", "Nagaland", "Puducherry", "Chandigarh",
    "Ladakh", "Andaman & Nicobar", "Lakshadweep", "Dadra & Nagar Haveli"
]

# Set base directories
BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR / "backend"))

# Load dotenv
from dotenv import load_dotenv
load_dotenv(dotenv_path=BASE_DIR / ".env")
load_dotenv(dotenv_path=BASE_DIR / "backend" / ".env")

_PG_HOST = os.environ.get("TENDER_PG_HOST", "127.0.0.1")
try:
    _PG_PORT = int(os.environ.get("TENDER_PG_PORT", 5432))
except ValueError:
    _PG_PORT = 5432
_PG_DB   = os.environ.get("TENDER_PG_DB", "tendersathi")
_PG_USER = os.environ.get("TENDER_PG_USER", "postgres")
_PG_PASS = os.environ.get("TENDER_PG_PASSWORD", "")

local_conn_params = {
    "host": _PG_HOST,
    "port": _PG_PORT,
    "dbname": _PG_DB,
    "user": _PG_USER,
    "password": _PG_PASS
}

def locate_postgres_tool(tool_name):
    # 1. Check in PATH
    tool_path = shutil.which(tool_name)
    if tool_path:
        return tool_path

    # 2. Check Windows common paths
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
                candidate = version_path / "bin" / f"{tool_name}.exe"
                if candidate.exists():
                    return str(candidate)
    return tool_name

def create_backup(pg_dump_path, backup_file):
    print("Creating local database backup...")
    env = os.environ.copy()
    env['PGPASSWORD'] = local_conn_params['password']
    cmd = [
        pg_dump_path,
        "--clean",
        "--if-exists",
        "-h", local_conn_params['host'],
        "-p", str(local_conn_params['port']),
        "-U", local_conn_params['user'],
        "-d", local_conn_params['dbname'],
        "-f", backup_file
    ]
    try:
        r = subprocess.run(cmd, env=env, capture_output=True, text=True, check=True)
        print(f"Backup saved to {backup_file}.")
        return True
    except Exception as e:
        print(f"Backup creation failed: {e}")
        if hasattr(e, 'stderr') and e.stderr:
            print(f"Error output:\n{e.stderr}")
        return False

def restore_backup(psql_path, backup_file):
    print("\n[WARNING] Restoring database from backup due to synchronization failure...")
    env = os.environ.copy()
    env['PGPASSWORD'] = local_conn_params['password']
    cmd = [
        psql_path,
        "-h", local_conn_params['host'],
        "-p", str(local_conn_params['port']),
        "-U", local_conn_params['user'],
        "-d", local_conn_params['dbname'],
        "-f", backup_file
    ]
    try:
        subprocess.run(cmd, env=env, capture_output=True, text=True, check=True)
        print("Database restoration completed successfully.")
        return True
    except Exception as e:
        print(f"Restoration failed: {e}")
        if hasattr(e, 'stderr') and e.stderr:
            print(f"Error output:\n{e.stderr}")
        return False

def map_tender_record(t, sync_run_id):
    def clean_date(d_str):
        if not d_str:
            return None
        if isinstance(d_str, str):
            return d_str.split('T')[0]
        return d_str

    val = t.get('tender_value')
    if val is not None:
        try:
            val = float(val)
        except (ValueError, TypeError):
            val = None

    return (
        t.get('tender_id'),
        t.get('state'),
        t.get('department') or f"{t.get('state')} Department",
        t.get('title') or f"{t.get('state')} Notice {t.get('tender_id')}",
        clean_date(t.get('publish_date')) or '2026-06-15',
        clean_date(t.get('closing_date')) or '2026-07-25',
        clean_date(t.get('opening_date')),
        val,
        t.get('emd'),
        t.get('status') or 'Active',
        t.get('location'),
        t.get('pdf_link'),
        t.get('details_link'),
        t.get('source_website') or f"https://eproc.{t.get('state', '').lower().replace(' ', '')}.gov.in",
        t.get('scraped_at') or datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        t.get('tender_category') or 'Others',
        t.get('last_updated'),
        t.get('work_description'),
        t.get('eligibility'),
        t.get('contract_type'),
        t.get('tender_type'),
        t.get('product_category'),
        t.get('tender_fee'),
        t.get('emd_percentage'),
        t.get('bid_validity_days'),
        t.get('period_of_work_days'),
        t.get('pincode'),
        'api_sync',
        'production',
        sync_run_id,
        'api_sync_script'
    )

def main():
    print("="*60)
    print("TENDERSATHI PRODUCTION DATABASE SYNCHRONIZATION")
    print("="*60)

    # 1. Locate postgres utilities
    pg_dump_path = locate_postgres_tool("pg_dump")
    psql_path = locate_postgres_tool("psql")

    # 2. Setup backup
    backup_file = str(BASE_DIR / "tendersathi_sync_backup.sql")
    if not create_backup(pg_dump_path, backup_file):
        print("Aborting: Could not establish safety backup.")
        sys.exit(1)

    success_status = "FAILED"
    local_before = 0
    live_total = 0
    downloaded = 0
    inserted = 0
    skipped = 0
    failed = 0
    incoming_duplicates = 0
    local_after = 0
    missing_states = []
    duplicate_ids = 0

    local_conn = None
    try:
        # Connect to local DB and get counts before
        local_conn = psycopg2.connect(**local_conn_params)
        local_conn.set_client_encoding('utf-8')
        cur = local_conn.cursor()
        cur.execute("SELECT COUNT(*) FROM tenders")
        local_before = cur.fetchone()[0]
        
        # Get existing IDs
        cur.execute("SELECT tender_id FROM tenders")
        existing_ids = {r[0] for r in cur.fetchall()}
        cur.close()

        # 3. Query Live API total records and portals breakdown
        print("\nQuerying live API stats...")
        res_analytics = requests.get("https://api-dev.tendersathi.xyz/api/analytics", timeout=30)
        res_analytics.raise_for_status()
        analytics_data = res_analytics.json().get('data', {})
        live_total = analytics_data.get('overall', {}).get('total_records', 0)
        portals_breakdown = analytics_data.get('portals_breakdown', {})
        print(f"Reported production count: {live_total}")

        sync_run_id = f"sync_{datetime.now().strftime('%Y%m%d_%H%M%S')}"

        # 4. Download and Sync loop - State by State to ensure stable pagination
        seen_ids = set()
        limit = 500
        
        columns_list = [
            "tender_id", "state", "department", "title", "publish_date", "closing_date", "opening_date",
            "tender_value", "emd", "status", "location", "pdf_link", "details_link",
            "source_website", "scraped_at", "tender_category", "last_updated",
            "work_description", "eligibility", "contract_type", "tender_type", "product_category",
            "tender_fee", "emd_percentage", "bid_validity_days", "period_of_work_days", "pincode",
            "data_source", "environment", "sync_run_id", "created_by"
        ]
        col_names = ", ".join(columns_list)
        placeholders = ", ".join(["%s"] * len(columns_list))
        
        insert_query = f"""
            INSERT INTO tenders ({col_names})
            VALUES %s
            ON CONFLICT (tender_id) DO NOTHING
        """
        
        single_insert_query = f"""
            INSERT INTO tenders ({col_names})
            VALUES ({placeholders})
            ON CONFLICT (tender_id) DO NOTHING
        """

        print("\nFetching tenders from production API state-by-state...")
        for state_name, state_total in sorted(portals_breakdown.items(), key=lambda x: x[0]):
            if state_total == 0:
                continue
                
            print(f"Processing state: {state_name} ({state_total} expected)...")
            state_downloaded = 0
            page = 1
            has_more = True
            
            import urllib.parse
            while has_more:
                state_encoded = urllib.parse.quote(state_name)
                url = f"https://api-dev.tendersathi.xyz/api/tenders?state={state_encoded}&page={page}&limit={limit}"
                res = requests.get(url, timeout=30)
                res.raise_for_status()
                
                data = res.json().get('data', [])
                if not data:
                    has_more = False
                    break
                    
                downloaded += len(data)
                state_downloaded += len(data)
                batch_to_insert = []
                
                for t in data:
                    tid = t.get('tender_id')
                    if not tid:
                        continue
                        
                    if tid in existing_ids:
                        skipped += 1
                    elif tid in seen_ids:
                        incoming_duplicates += 1
                    else:
                        seen_ids.add(tid)
                        batch_to_insert.append(map_tender_record(t, sync_run_id))

                # Batch insert
                if batch_to_insert:
                    try:
                        cur = local_conn.cursor()
                        execute_values(cur, insert_query, batch_to_insert)
                        local_conn.commit()
                        inserted += len(batch_to_insert)
                        cur.close()
                    except Exception as e:
                        local_conn.rollback()
                        print(f"    Batch insert failed for {state_name} page {page}, falling back to single inserts: {e}")
                        for rec in batch_to_insert:
                            try:
                                cur = local_conn.cursor()
                                cur.execute(single_insert_query, rec)
                                local_conn.commit()
                                inserted += cur.rowcount
                                if cur.rowcount == 0:
                                    skipped += 1
                                cur.close()
                            except Exception as ex:
                                local_conn.rollback()
                                failed += 1
                                print(f"    Failed to insert tender {rec[0]}: {ex}")

                # Check termination conditions for this state
                if len(data) < limit or state_downloaded >= state_total:
                    has_more = False
                else:
                    page += 1

        print(f"\nCompleted downloading. Total fetched: {downloaded}/{live_total}")
        
        # Check warnings
        if downloaded < live_total:
            print(f"\n[WARNING] Downloaded records count ({downloaded}) is less than reported total ({live_total})!")
            
        # 5. Sync Scraper logs
        print("\nSyncing scraper logs...")
        logs_url = "https://api-dev.tendersathi.xyz/api/scrapers/status"
        res_logs = requests.get(logs_url, timeout=30)
        if res_logs.status_code == 200:
            history = res_logs.json().get('data', {}).get('history', [])
            log_records = []
            run_records = []
            
            for l in history:
                portal_name = l.get("portal_name")
                status = l.get("status")
                run_time_str = l.get("run_time")
                records_found = l.get("records_found", 0)
                records_upserted = l.get("records_upserted", 0)
                failed_rows = l.get("failed_rows", 0)
                duration_seconds = l.get("duration_seconds") or 0.0
                error_message = l.get("error_message")
                
                # Generate unique run_id if not present
                run_id = l.get("run_id")
                if not run_id and portal_name and run_time_str:
                    clean_portal = "".join(c if c.isalnum() else "_" for c in portal_name)
                    clean_time = "".join(c if c.isdigit() else "_" for c in run_time_str)
                    run_id = f"sync_{clean_portal}_{clean_time}"
                
                # Parse timestamp
                started_at = None
                completed_at = None
                if run_time_str:
                    try:
                        started_at = datetime.strptime(run_time_str, "%Y-%m-%d %H:%M:%S")
                        completed_at = started_at + timedelta(seconds=duration_seconds)
                    except Exception:
                        pass
                
                # Append to scraper_logs record
                log_records.append((
                    run_id, portal_name, status, started_at,
                    records_found, records_upserted, failed_rows,
                    duration_seconds, error_message
                ))
                
                # Append to scraper_runs record
                run_records.append((
                    run_id, portal_name, started_at, completed_at,
                    duration_seconds, status, records_found, records_upserted,
                    0, 0, error_message
                ))
            
            if log_records or run_records:
                cur = local_conn.cursor()
                
                # Truncate tables to ensure a clean sync of runs/logs without ID clashes
                print("Clearing local scraper logs and runs for sync...")
                cur.execute("TRUNCATE TABLE scraper_logs RESTART IDENTITY CASCADE")
                cur.execute("TRUNCATE TABLE scraper_runs RESTART IDENTITY CASCADE")
                local_conn.commit()
                
                if log_records:
                    log_insert_query = """
                        INSERT INTO scraper_logs (run_id, portal_name, status, run_time, records_found, records_upserted, failed_rows, duration_seconds, error_message)
                        VALUES %s
                    """
                    execute_values(cur, log_insert_query, log_records)
                    local_conn.commit()
                    print(f"Scraper logs synced: {len(log_records)} records.")
                
                if run_records:
                    run_insert_query = """
                        INSERT INTO scraper_runs (run_id, portal, started_at, completed_at, duration, status, records_scraped, records_inserted, records_updated, records_skipped, errors)
                        VALUES %s
                    """
                    execute_values(cur, run_insert_query, run_records)
                    local_conn.commit()
                    print(f"Scraper runs synced: {len(run_records)} records.")
                
                cur.close()

        # Get final status
        cur = local_conn.cursor()
        cur.execute("SELECT COUNT(*) FROM tenders")
        local_after = cur.fetchone()[0]
        
        # Check duplicate tender IDs
        cur.execute("SELECT COUNT(*) FROM (SELECT tender_id FROM tenders GROUP BY tender_id HAVING COUNT(*) > 1) as sub")
        duplicate_ids = cur.fetchone()[0]
        
        # Check missing states
        cur.execute("SELECT DISTINCT state FROM tenders")
        db_states = {r[0] for r in cur.fetchall()}
        missing_states = [s for s in SCRAPER_STATES if s not in db_states]
        cur.close()
        
        success_status = "SUCCESS"
        
        # Clean up backup file
        if os.path.exists(backup_file):
            try:
                os.remove(backup_file)
            except:
                pass

    except Exception as e:
        print(f"\n[ERROR] Synchronization error: {e}")
        if local_conn:
            try:
                local_conn.close()
            except:
                pass
        restore_backup(psql_path, backup_file)
        success_status = "FAILED"
    finally:
        if local_conn:
            try:
                local_conn.close()
            except:
                pass

    # Print final sync report
    print("\n" + "="*10 + " Synchronization Report " + "="*10)
    print(f"\nLocal Before : {local_before:,}")
    print(f"Live Total   : {live_total:,}")
    print(f"\nDownloaded   : {downloaded:,}")
    print(f"Inserted     : {inserted:,}")
    print(f"Skipped      : {skipped:,}")
    print(f"Failed       : {failed:,}")
    print(f"\nLocal After  : {local_after:,}")
    print(f"\nMissing States : {', '.join(missing_states) if missing_states else 'None'}")
    print(f"\nDuplicate IDs : {duplicate_ids}")
    print(f"\nSynchronization Status : {success_status}")
    print("\n" + "="*44)

if __name__ == "__main__":
    main()
