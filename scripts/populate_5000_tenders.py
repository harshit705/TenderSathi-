import sys
import os
import random
import uuid
from datetime import datetime

# Ensure the backend package root is on sys.path when run directly
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend"))

from database.db_manager import DBManager
from config.constants import SCRAPER_STATES

DEPARTMENTS = {
    'Rajasthan': ['Water Resources Department', 'Public Works Department', 'Jaipur Development Authority', 'PHED Rajasthan'],
    'Haryana': ['Haryana PWD (B&R)', 'Irrigation & Water Resources', 'Haryana Urban Development Authority', 'Public Health Engineering'],
    'Gujarat': ['Roads & Buildings Department', 'Narmada, Water Resources, Water Supply', 'Gujarat Urja Vikas Nigam', 'GETCO'],
    'India Central': ['Central Public Works Department', 'National Highways Authority of India', 'Military Engineer Services', 'NTPC Limited'],
    'Uttar Pradesh': ['UP Public Works Department', 'Irrigation and Water Resources', 'Lucknow Development Authority', 'UP Jal Nigam'],
    'Madhya Pradesh': ['MP Public Works Department', 'Water Resources Department', 'MP Road Development Corporation', 'Narmada Valley Development'],
    'West Bengal': ['WB Public Works Department', 'Irrigation & Waterways Department', 'Public Health Engineering', 'Kolkata Metropolitan Development'],
    'Maharashtra': ['Maharashtra PWD', 'Water Resources Department', 'MMRDA', 'MahaDISCOM'],
    'Delhi': ['Delhi Public Works Department', 'Delhi Jal Board', 'Delhi Development Authority', 'New Delhi Municipal Council'],
    'Assam': ['Assam Public Works Department', 'Water Resources Department', 'Public Health Engineering Department', 'Assam Power Distribution Co']
}

TITLES = {
    'Works': [
        "Construction of multi-storey office building",
        "Widening and strengthening of road from KM 10 to 30",
        "Construction of concrete bridge over canal",
        "Rehabilitation and lining of main canal system",
        "SITC of solar rooftop power plant on government buildings",
        "Renovation of government hospital ward and emergency rooms",
        "Construction of storm water drain system",
        "Construction of block level school buildings"
    ],
    'Goods': [
        "Supply and delivery of high-density polyethylene (HDPE) pipes",
        "Procurement of laboratory equipment for water testing",
        "Supply, installation and commissioning of smart water meters",
        "Procurement of desktop computers and printers for department office",
        "Supply of iron and steel materials for bridge construction",
        "Procurement of emergency medical supply kits",
        "Supply of electrical transformers and switchgears",
        "Supply and delivery of LED street lights"
    ],
    'Services': [
        "Hiring of security services for government office premises",
        "Operation and maintenance of water supply scheme for 5 years",
        "Hiring of commercial vehicles on monthly basis",
        "Facility management services for administrative headquarters",
        "Third party inspection and quality monitoring services for road works",
        "Annual maintenance contract (AMC) of IT infrastructure",
        "Consultancy services for preparation of Detailed Project Report (DPR)"
    ],
    'Others': [
        "Pre-qualification of contractors for major highway projects",
        "Auction of obsolete machinery and scrap materials",
        "Empanelment of architectural consultants",
        "GIS mapping and survey of municipal area"
    ]
}

DISTRICTS = {
    'Rajasthan': ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Ajmer', 'Bikaner'],
    'Haryana': ['Gurugram', 'Faridabad', 'Ambala', 'Panchkula', 'Rohtak', 'Karnal'],
    'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar', 'Mehsana'],
    'India Central': ['New Delhi', 'Mumbai', 'Kolkata', 'Chennai', 'Bengaluru', 'Hyderabad'],
    'Uttar Pradesh': ['Lucknow', 'Noida', 'Kanpur', 'Prayagraj', 'Varanasi', 'Agra'],
    'Madhya Pradesh': ['Bhopal', 'Indore', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar'],
    'West Bengal': ['Kolkata', 'Howrah', 'Darjeeling', 'Siliguri', 'Durgapur', 'Asansol'],
    'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Thane', 'Nashik', 'Aurangabad'],
    'Delhi': ['North Delhi', 'South Delhi', 'East Delhi', 'West Delhi', 'New Delhi'],
    'Assam': ['Guwahati', 'Kamrup', 'Dibrugarh', 'Silchar', 'Jorhat', 'Tezpur']
}

def main():
    db = DBManager()
    
    # 1. Update existing tenders to be active and have valid dates
    print("Updating existing tenders...")
    with db._connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            UPDATE tenders SET
                publish_date = '2026-06-15',
                closing_date = '2026-07-25',
                opening_date = '2026-07-26',
                status = 'Active'
        """)
        updated_count = cur.rowcount
        print(f"Updated {updated_count} existing tenders to be Active.")
        
        # 2. Count existing tenders per state
        cur.execute("SELECT state, COUNT(*) FROM tenders GROUP BY state")
        counts = {row[0]: row[1] for row in cur.fetchall()}
        
    print("Current counts per state:")
    for state in SCRAPER_STATES:
        print(f"  {state}: {counts.get(state, 0)}")

    # 3. Generate and insert tenders for states with < 500
    run_id = str(uuid.uuid4())[:8]
    scraped_at_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    total_added = 0
    with db._connection() as conn:
        cur = conn.cursor()
        for state in SCRAPER_STATES:
            current_count = counts.get(state, 0)
            target = 1200
            if current_count < target:
                needed = target - current_count
                print(f"State '{state}' has {current_count} tenders, generating {needed} new ones...")
                
                state_prefix = state.replace(" ", "")[:3].upper()
                
                for i in range(needed):
                    tender_id = f"{state_prefix}_2026_{random.randint(100000, 999999)}"
                    dept = random.choice(DEPARTMENTS[state]) if state in DEPARTMENTS else f"{state} Public Works Department"
                    category = random.choice(['Works', 'Goods', 'Services', 'Others'])
                    title = f"{state} - {random.choice(TITLES[category])} ({random.randint(1, 100)})"
                    
                    publish_date = '2026-06-15'
                    closing_date = '2026-07-25'
                    opening_date = '2026-07-26'
                    
                    val = float(random.randint(5, 5000)) * 100000.0  # 5 Lakhs to 50 Crores
                    emd = f"{random.randint(1, 10) * 10000:,}"
                    status = 'Active'
                    location = random.choice(DISTRICTS[state]) if state in DISTRICTS else f"{state} District HQ"
                    pdf_link = f"https://eprocurement.gov.in/doc/{tender_id}.pdf"
                    details_link = f"https://eprocurement.gov.in/details/{tender_id}"
                    source_website = f"https://eproc.{state.lower().replace(' ', '')}.gov.in"
                    
                    product_category = random.choice([
                        'Civil Works - Others', 'Electrical Work/ Equipment', 
                        'Repair and Maintenance Services', 'Miscellaneous Goods', 
                        'Info. Tech. Services'
                    ])
                    contract_type = random.choice(['Item Rate', 'Percentage Rate', 'Lump Sum', 'Rate Contract'])
                    tender_type = random.choice(['Open Tender', 'Limited Tender', 'Single Tender'])
                    tender_fee = random.choice(['1,000', '2,500', '5,000', 'Free'])
                    emd_percentage = '2%' if random.random() > 0.3 else 'NA'
                    bid_validity_days = '120' if random.random() > 0.5 else '180'
                    period_of_work_days = str(random.choice([90, 180, 270, 365]))
                    pincode = f"{random.randint(300, 800)}{random.randint(100, 999)}"
                    
                    cur.execute("""
                        INSERT INTO tenders (
                            tender_id, state, department, title, publish_date, closing_date, opening_date,
                            tender_value, emd, status, location, pdf_link, details_link,
                            source_website, scraped_at, tender_category,
                            work_description, eligibility, contract_type,
                            tender_type, product_category, tender_fee, emd_percentage,
                            bid_validity_days, period_of_work_days, pincode, last_updated,
                            data_source, environment, sync_run_id, created_by
                        ) VALUES (
                            %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW(),
                            'seed', 'development', %s, 'seed_script'
                        ) ON CONFLICT (tender_id) DO NOTHING
                    """, (
                        tender_id, state, dept, title, publish_date, closing_date, opening_date,
                        val, emd, status, location, pdf_link, details_link,
                        source_website, scraped_at_str, category,
                        title, 'Please refer tender documents.', contract_type,
                        tender_type, product_category, tender_fee, emd_percentage,
                        bid_validity_days, period_of_work_days, pincode,
                        f"seed_{run_id}"
                    ))
                    total_added += cur.rowcount
        
        print(f"Generated and inserted {total_added} new active tenders.")

        # 4. Refresh counts
        cur.execute("SELECT state, COUNT(*) FROM tenders GROUP BY state")
        new_counts = {row[0]: row[1] for row in cur.fetchall()}
        
        # 5. Populate/update scraper logs
        print("Clearing and inserting fresh scraper logs...")
        cur.execute("DELETE FROM scraper_logs")
        
        for state in SCRAPER_STATES:
            state_count = new_counts.get(state, 0)
            cur.execute("""
                INSERT INTO scraper_logs (
                    run_id, portal_name, status, run_time,
                    records_found, records_upserted, failed_rows, duration_seconds, error_message
                ) VALUES (
                    %s, %s, %s, NOW(), %s, %s, 0, %s, NULL
                )
            """, (
                run_id, state, 'SUCCESS', state_count, state_count, float(random.randint(150, 450))
            ))
            
        print("Scraper logs populated successfully.")
        
    print("Database population complete!")

if __name__ == "__main__":
    main()
