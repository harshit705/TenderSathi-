import sys
import os
import psycopg2
import requests
import json
from datetime import date, datetime

# Local connection params
local_conn_params = {
    "host": "127.0.0.1",
    "port": 5435,
    "dbname": "tendersathi",
    "user": "postgres",
    "password": ""
}

# API endpoints
TENDERS_API_URL = "https://api-dev.tendersathi.xyz/api/scrapers/import-bulk"
LOGS_API_URL = "https://api-dev.tendersathi.xyz/api/scrapers/import-logs"

def serialize_datetime(obj):
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    raise TypeError(f"Type {type(obj)} not serializable")

def push_tenders():
    print("Fetching local tenders...")
    try:
        local_conn = psycopg2.connect(**local_conn_params)
        local_cur = local_conn.cursor()
        local_cur.execute("SELECT * FROM tenders")
        columns = [desc[0] for desc in local_cur.description]
        rows = local_cur.fetchall()
        print(f"Loaded {len(rows)} tenders from local DB.")
        
        local_cur.close()
        local_conn.close()
        
        if not rows:
            print("No tenders to sync.")
            return
            
        tenders_data = [dict(zip(columns, r)) for r in rows]
        
        # Post in batches of 200 to avoid request size limits
        batch_size = 200
        for i in range(0, len(tenders_data), batch_size):
            batch = tenders_data[i:i+batch_size]
            serialized_batch = json.loads(json.dumps(batch, default=serialize_datetime))
            
            print(f"Pushing batch {i // batch_size + 1} ({len(batch)} tenders)...")
            res = requests.post(TENDERS_API_URL, json=serialized_batch, timeout=60)
            if res.status_code == 200:
                print(f"Batch {i // batch_size + 1} pushed successfully: {res.json().get('message')}")
            else:
                print(f"Failed pushing batch {i // batch_size + 1}: {res.status_code} - {res.text}")
                
    except Exception as e:
        print(f"Error pushing tenders: {e}")

def push_logs():
    print("Fetching local scraper logs...")
    try:
        local_conn = psycopg2.connect(**local_conn_params)
        local_cur = local_conn.cursor()
        local_cur.execute("SELECT * FROM scraper_logs")
        columns = [desc[0] for desc in local_cur.description]
        rows = local_cur.fetchall()
        print(f"Loaded {len(rows)} scraper logs from local DB.")
        
        local_cur.close()
        local_conn.close()
        
        if not rows:
            print("No logs to sync.")
            return
            
        logs_data = [dict(zip(columns, r)) for r in rows]
        serialized_logs = json.loads(json.dumps(logs_data, default=serialize_datetime))
        
        print("Pushing scraper logs...")
        res = requests.post(LOGS_API_URL, json=serialized_logs, timeout=60)
        if res.status_code == 200:
            print(f"Scraper logs pushed successfully: {res.json().get('message')}")
        else:
            print(f"Failed pushing scraper logs: {res.status_code} - {res.text}")
            
    except Exception as e:
        print(f"Error pushing logs: {e}")

if __name__ == "__main__":
    push_tenders()
    push_logs()
