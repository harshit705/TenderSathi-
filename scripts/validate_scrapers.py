import sys
import os
import time
import urllib3
import requests
from datetime import datetime

# Suppress insecure request warnings if portals use self-signed certificates
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# Ensure backend package is on sys.path
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend"))
from database.db_manager import DBManager
from config.constants import SCRAPER_STATES

def check_url(url, expected_pdf=False):
    """Verify that a URL is reachable, returns 200, has non-zero size and valid type."""
    if not url or not url.startswith("http"):
        return False, "Invalid URL format"
    
    # Handle multiple URLs separated by semicolon
    if ";" in url:
        url = url.split(";")[0].strip()

    try:
        # Use HEAD request first to verify headers
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
        }
        r = requests.head(url, headers=headers, timeout=8, verify=False)
        
        # If HEAD fails or returns method not allowed, fall back to GET (first 2KB)
        if r.status_code in (404, 405, 501):
            r = requests.get(url, headers=headers, stream=True, timeout=8, verify=False)
            # Read first 2KB to check file size and headers without downloading full content
            chunk = next(r.iter_content(chunk_size=2048), b"")
            size = len(chunk)
            content_type = r.headers.get("Content-Type", "").lower()
            r.close()
        else:
            size = int(r.headers.get("Content-Length", 1))
            content_type = r.headers.get("Content-Type", "").lower()

        if r.status_code != 200:
            return False, f"HTTP {r.status_code}"
        
        if size == 0:
            return False, "Empty file content"

        if expected_pdf:
            # Some portals respond 200 OK with HTML error page for missing files
            if "html" in content_type:
                return False, "Returned HTML instead of PDF"
        
        return True, "OK"
    except Exception as e:
        return False, str(e)

def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    print("=" * 75)
    print("      TENDERSATHI PRODUCTION SCRAPER & DATA INTEGRITY AUDIT TOOL")
    print("=" * 75)
    
    db = DBManager()
    
    with db._connection() as conn:
        cur = conn.cursor()
        
        # 1. Overall Database Provenance Check
        cur.execute("SELECT COUNT(*) FROM tenders WHERE is_deleted IS NOT TRUE")
        total_records = cur.fetchone()[0]
        
        cur.execute("SELECT COUNT(*) FROM (SELECT tender_id FROM tenders WHERE is_deleted IS NOT TRUE GROUP BY tender_id HAVING COUNT(*) > 1) s")
        duplicate_ids = cur.fetchone()[0]
        
        cur.execute("SELECT COUNT(*) FROM (SELECT details_link FROM tenders WHERE is_deleted IS NOT TRUE AND details_link IS NOT NULL GROUP BY details_link HAVING COUNT(*) > 1) s")
        duplicate_urls = cur.fetchone()[0]

        cur.execute("SELECT COUNT(*) FROM tenders WHERE is_deleted IS NOT TRUE AND last_updated >= NOW() - INTERVAL '24 HOURS'")
        fresh_24h = cur.fetchone()[0]

        cur.execute("SELECT COUNT(*) FROM tenders WHERE is_deleted IS NOT TRUE AND (tender_id IS NULL OR state IS NULL OR department IS NULL OR closing_date IS NULL OR details_link IS NULL)")
        missing_mandatory = cur.fetchone()[0]
        
        dup_pct = (duplicate_ids / total_records * 100.0) if total_records > 0 else 0.0
        fresh_pct = (fresh_24h / total_records * 100.0) if total_records > 0 else 0.0
        comp_pct = ((total_records - missing_mandatory) / total_records * 100.0) if total_records > 0 else 100.0

        print("\n=== SYSTEM OVERALL INTEGRITY ===")
        print(f"  Configured Portals:            {len(SCRAPER_STATES)}")
        print(f"  Total Active Database Records: {total_records}")
        print(f"  Duplicate IDs %:              {dup_pct:.2f}% ({duplicate_ids} duplicates) [{'PASS' if duplicate_ids == 0 else 'WARNING'}]")
        print(f"  Duplicate URLs:               {duplicate_urls} [{'PASS' if duplicate_urls == 0 else 'WARNING'}]")
        print(f"  Freshness (scraped in 24h):   {fresh_pct:.2f}% ({fresh_24h} records)")
        print(f"  Mandatory Field Completeness: {comp_pct:.2f}% [{'PASS' if missing_mandatory == 0 else 'FAIL'}]")
        
        # 2. Per State Audit Checks
        print("\n=== PER-STATE DATA QUALITY AUDIT ===")
        
        for state in SCRAPER_STATES:
            # Record Counts
            cur.execute("SELECT COUNT(*), COUNT(DISTINCT tender_id) FROM tenders WHERE is_deleted IS NOT TRUE AND state = %s", (state,))
            tot, dist_id = cur.fetchone()
            
            # Freshness (last 24 hours)
            cur.execute("SELECT COUNT(*) FROM tenders WHERE is_deleted IS NOT TRUE AND state = %s AND last_updated >= NOW() - INTERVAL '24 HOURS'", (state,))
            fresh_count = cur.fetchone()[0]
            
            # Department Diversity
            cur.execute("SELECT COUNT(DISTINCT department) FROM tenders WHERE is_deleted IS NOT TRUE AND state = %s", (state,))
            dist_depts = cur.fetchone()[0]
            
            # Category count
            cur.execute("SELECT COUNT(DISTINCT tender_category) FROM tenders WHERE is_deleted IS NOT TRUE AND state = %s", (state,))
            dist_cats = cur.fetchone()[0]
            
            # Missing fields
            cur.execute("SELECT COUNT(*) FROM tenders WHERE is_deleted IS NOT TRUE AND state = %s AND (pdf_link IS NULL OR pdf_link = '')", (state,))
            missing_pdfs = cur.fetchone()[0]
            
            # Scraper Timestamps
            cur.execute("SELECT MAX(completed_at) FROM scraper_runs WHERE portal = %s AND status = 'SUCCESS'", (state,))
            last_scrape = cur.fetchone()[0]
            last_scrape_str = str(last_scrape) if last_scrape else "Never"
            
            print(f"\n* {state}")
            print(f"   ----------------------------------------")
            print(f"   Total Records:      {tot} (Unique IDs: {dist_id})")
            print(f"   Fresh (last 24h):   {fresh_count} records updated")
            
            # Department Diversity Evaluation
            dept_status = "PASS"
            if dist_depts <= 1 and tot > 0:
                dept_status = "WARNING (Single department)"
            print(f"   Departments:        {dist_depts} distinct procuring divisions [{dept_status}]")
            print(f"   Categories:         {dist_cats} distinct categories")
            print(f"   Latest Scrape:      {last_scrape_str}")
            print(f"   Missing PDFs:       {missing_pdfs} records")
            
            # Perform Live Link Audit on 2 sample records
            cur.execute("""
                SELECT title, department, details_link, pdf_link 
                FROM tenders 
                WHERE is_deleted IS NOT TRUE AND state = %s AND details_link IS NOT NULL
                ORDER BY last_updated DESC
                LIMIT 2
            """, (state,))
            samples = cur.fetchall()
            
            if samples:
                print(f"   --- Live Connection Auditing (Sample Records) ---")
                for idx, (title, dept, d_link, p_link) in enumerate(samples, 1):
                    # Check details link
                    if d_link and "eprocurement.gov.in/details" in d_link:
                        d_ok, d_msg = False, "Mock URL Placeholder"
                    else:
                        d_ok, d_msg = check_url(d_link, expected_pdf=False)
                        
                    # Check pdf link
                    if p_link and "eprocurement.gov.in/doc" in p_link:
                        p_ok, p_msg = False, "Mock PDF Placeholder"
                    else:
                        p_ok, p_msg = check_url(p_link, expected_pdf=True)
                    
                    status_d = "OK" if d_ok else f"FAIL ({d_msg})"
                    status_p = "OK" if p_ok else f"FAIL ({p_msg})"
                    
                    # Truncate title/dept for formatting
                    short_title = title[:45] + "..." if len(title) > 45 else title
                    short_dept = dept[:45] + "..." if len(dept) > 45 else dept
                    
                    print(f"     [{idx}] Record: {short_title}")
                    print(f"         Dept:   {short_dept}")
                    print(f"         Detail: {status_d}")
                    print(f"         PDF:    {status_p}")
            else:
                print(f"     WARNING: No sample records available for live auditing.")

    print("\n" + "="*70)
    print("                           AUDIT COMPLETED")
    print("="*70)

if __name__ == '__main__':
    main()
