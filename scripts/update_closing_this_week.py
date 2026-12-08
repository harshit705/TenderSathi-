import sys
import os
import random
from datetime import datetime, timedelta

# Ensure the backend package root is on sys.path when run directly
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend"))

from database.db_manager import DBManager
from config.constants import SCRAPER_STATES

def main():
    db = DBManager()
    
    today = datetime.now() # System today's date
    
    # We will update 15 tenders in each state to close in the next 2-6 days
    dates = [
        (today + timedelta(days=2)).strftime("%Y-%m-%d"),
        (today + timedelta(days=3)).strftime("%Y-%m-%d"),
        (today + timedelta(days=4)).strftime("%Y-%m-%d"),
        (today + timedelta(days=5)).strftime("%Y-%m-%d"),
        (today + timedelta(days=6)).strftime("%Y-%m-%d"),
    ]
    
    total_updated = 0
    with db._connection() as conn:
        cur = conn.cursor()
        for state in SCRAPER_STATES:
            # Fetch 15 random tenders for this state
            cur.execute("""
                SELECT tender_id FROM tenders 
                WHERE state = %s AND status = 'Active'
                LIMIT 15
            """, (state,))
            tids = [r[0] for r in cur.fetchall()]
            
            for tid in tids:
                closing_date = random.choice(dates)
                opening_date = (datetime.strptime(closing_date, "%Y-%m-%d") + timedelta(days=1)).strftime("%Y-%m-%d")
                cur.execute("""
                    UPDATE tenders SET
                        closing_date = %s,
                        opening_date = %s
                    WHERE tender_id = %s
                """, (closing_date, opening_date, tid))
                total_updated += cur.rowcount
                
    print(f"Successfully updated {total_updated} tenders to close this week.")

if __name__ == "__main__":
    main()
