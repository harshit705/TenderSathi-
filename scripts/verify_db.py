import sys, os
sys.path.insert(0, os.path.join(os.getcwd(), 'backend'))
from database.db_manager import DBManager
db = DBManager()

SCRAPER_STATES = [
    'Rajasthan','Gujarat','Haryana','Uttar Pradesh','Madhya Pradesh',
    'West Bengal','Maharashtra','Delhi','Assam','India Central',
    'Bihar','Kerala','Odisha','Chhattisgarh','Jharkhand',
    'Himachal Pradesh','Jammu & Kashmir','Goa','Arunachal Pradesh','Tamil Nadu',
    'Punjab','Uttarakhand','Sikkim','Tripura','Meghalaya',
    'Manipur','Mizoram','Nagaland','Puducherry','Chandigarh',
    'Ladakh','Andaman & Nicobar','Lakshadweep','Dadra & Nagar Haveli'
]

with db._connection() as conn:
    conn.set_client_encoding('utf-8')
    cur = conn.cursor()

    # 1. Duplicate titles
    cur.execute("""
        SELECT title, COUNT(*) as cnt
        FROM tenders
        GROUP BY title
        HAVING COUNT(*) > 1
        ORDER BY cnt DESC
        LIMIT 20
    """)
    dups = cur.fetchall()
    print(f"[1] DUPLICATE TITLES: {len(dups)} groups found")
    for d in dups[:10]:
        print(f"   ({d[1]}x) {str(d[0])[:80]}")

    # 2. NULL critical fields
    for col in ['title', 'department', 'state', 'closing_date', 'tender_category']:
        cur.execute(f"SELECT COUNT(*) FROM tenders WHERE {col} IS NULL")
        cnt = cur.fetchone()[0]
        print(f"[2] NULL {col}: {cnt} rows")
    cur.execute("SELECT COUNT(*) FROM tenders WHERE tender_value IS NULL")
    cnt = cur.fetchone()[0]
    print(f"[2] NULL tender_value (informational): {cnt} rows")

    # 3. Total active
    cur.execute("SELECT COUNT(*) FROM tenders WHERE status='Active' AND closing_date >= CURRENT_DATE")
    total = cur.fetchone()[0]
    print(f"[3] TOTAL ACTIVE tenders (closing >= today): {total}")

    # 4. Per-state counts
    cur.execute("SELECT state, COUNT(*) FROM tenders GROUP BY state ORDER BY COUNT(*) DESC")
    print("[4] PER-STATE COUNTS:")
    for row in cur.fetchall():
        print(f"   {row[0]}: {row[1]}")

    # 5. Unexpected states
    placeholders = ','.join(['%s'] * len(SCRAPER_STATES))
    cur.execute(f"SELECT DISTINCT state FROM tenders WHERE state NOT IN ({placeholders})", SCRAPER_STATES)
    unknown = cur.fetchall()
    print(f"[5] UNEXPECTED STATES: {unknown}")

    # 6. Geography mismatch - India Central tenders reassigned to other states
    cur.execute("""
        SELECT state, COUNT(*) FROM tenders
        WHERE state != 'India Central'
          AND (tender_id LIKE '2026_%' OR tender_id LIKE 'RAJ_2026%' OR tender_id LIKE 'GUJ_2026%'
               OR tender_id LIKE 'HAR_2026%' OR tender_id LIKE 'UttarPra_%' OR tender_id LIKE 'Mad_2026%'
               OR tender_id LIKE 'Wes_2026%' OR tender_id LIKE 'Mah_2026%' OR tender_id LIKE 'Del_2026%'
               OR tender_id LIKE 'Ass_2026%')
        GROUP BY state
    """)
    reassigned = cur.fetchall()
    print(f"[6] REASSIGNED INDIA-CENTRAL TENDERS (by state):")
    for row in reassigned:
        print(f"   {row[0]}: {row[1]}")

    # 7. Total tender_ids
    cur.execute("SELECT COUNT(*) FROM tenders")
    total_all = cur.fetchone()[0]
    print(f"[7] TOTAL ALL tenders in DB: {total_all}")

    # 8. Closing this week (Jul 1-7)
    cur.execute("SELECT COUNT(*) FROM tenders WHERE closing_date BETWEEN '2026-07-01' AND '2026-07-07'")
    this_week = cur.fetchone()[0]
    print(f"[8] CLOSING THIS WEEK (Jul 1-7): {this_week}")
