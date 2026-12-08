import sys
import os
import psycopg2
from psycopg2.extras import execute_values

# Local connection params
local_conn_params = {
    "host": "127.0.0.1",
    "port": 5435,
    "dbname": "tendersathi",
    "user": "postgres",
    "password": ""
}

# Dev connection params
dev_conn_params = {
    "host": "34.180.51.101",
    "port": 5432,
    "dbname": "tenders",
    "user": "harshit_dev",
    "password": "K@6#u\"H%ieZ^Eh2O"
}

def sync_table(table_name, conflict_target):
    print(f"Syncing table: {table_name}...")
    try:
        # Connect to local DB
        local_conn = psycopg2.connect(**local_conn_params)
        local_cur = local_conn.cursor()
        
        # Get all records from local table
        local_cur.execute(f"SELECT * FROM {table_name}")
        columns = [desc[0] for desc in local_cur.description]
        rows = local_cur.fetchall()
        print(f"Loaded {len(rows)} rows from local {table_name} table.")
        
        local_cur.close()
        local_conn.close()
        
        if not rows:
            print(f"No records to sync for {table_name}.")
            return
            
        # Connect to dev DB
        dev_conn = psycopg2.connect(**dev_conn_params)
        dev_cur = dev_conn.cursor()
        
        # Build insert query with ON CONFLICT UPDATE
        col_names = ", ".join(columns)
        
        # Construct update assignments for all columns except conflict target
        update_set_parts = []
        for col in columns:
            if col not in conflict_target:
                update_set_parts.append(f"{col} = EXCLUDED.{col}")
        
        update_set_str = ", ".join(update_set_parts)
        conflict_str = ", ".join(conflict_target)
        
        insert_query = f"""
            INSERT INTO {table_name} ({col_names})
            VALUES %s
            ON CONFLICT ({conflict_str})
            DO UPDATE SET {update_set_str}
        """
        
        # Execute in batches
        batch_size = 500
        for i in range(0, len(rows), batch_size):
            batch = rows[i:i+batch_size]
            execute_values(dev_cur, insert_query, batch)
            dev_conn.commit()
            print(f"Uploaded batch {i // batch_size + 1} ({len(batch)} rows) for {table_name}.")
            
        dev_cur.close()
        dev_conn.close()
        print(f"Sync for {table_name} completed successfully!\n")
        
    except Exception as e:
        print(f"Error syncing {table_name}: {e}\n")

if __name__ == "__main__":
    # Sync tenders
    sync_table("tenders", ["tender_id"])
    # Sync scraper_logs
    sync_table("scraper_logs", ["id"])
