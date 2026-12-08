"""
seed_data.py — All demo seed records extracted from frontend hardcoded constants.
This module is ONLY imported by seed_db.py and never by runtime application code.
"""
import json

# ---------------------------------------------------------------------------
# ERP TENDER WORKFLOWS  (from erpState.ts DEFAULT_TENDERS)
# ---------------------------------------------------------------------------
SEED_ERP_TENDERS = [
    {
        "tender_id": "TND-RJ-892",
        "title": "Rajasthan Canal Rehabilitation Works",
        "assigned_to": "Harshit Sharma (Analyst)",
        "status": "Under Review",
        "owner": "Analyst",
        "priority": "High",
        "completion_percent": 55,
        "last_modified": "Jun 12, 2026 11:45",
        "decision": None,
        "checklist_json": json.dumps({
            "eligibility": {"registrationValid": True, "taxCompliance": True, "jvAlignment": False},
            "technical": {"experienceProof": True, "equipmentLedger": False},
            "financial": {"turnoverMet": True, "solvencyCertified": False},
            "emd": {"emdConformity": True, "feeWaiverMatch": False}
        }),
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "Water Resources Department",
        "state": "Rajasthan",
        "tender_value": 85000000,
        "publish_date": "2026-06-05",
        "closing_date": "2026-06-16",
    },
    {
        "tender_id": "TND-DL-104",
        "title": "CPWD Delhi Hospital Renovations",
        "assigned_to": "Harshit Sharma (Analyst)",
        "status": "Report Ready",
        "owner": "Client",
        "priority": "Medium",
        "completion_percent": 100,
        "last_modified": "Jun 11, 2026 18:22",
        "decision": "Recommended",
        "checklist_json": json.dumps({
            "eligibility": {"registrationValid": True, "taxCompliance": True, "jvAlignment": True},
            "technical": {"experienceProof": True, "equipmentLedger": True},
            "financial": {"turnoverMet": True, "solvencyCertified": True},
            "emd": {"emdConformity": True, "feeWaiverMatch": True}
        }),
        "evaluation_submitted": True,
        "submitted_at": "11 Jun 2026 06:22 PM",
        "department": "Central Public Works Department",
        "state": "Delhi",
        "tender_value": 140000000,
        "publish_date": "2026-06-01",
        "closing_date": "2026-06-19",
    },
    {
        "tender_id": "TND-GJ-551",
        "title": "GETCO Grid Substation Grid Install",
        "assigned_to": "*Unassigned*",
        "status": "New",
        "owner": "Admin",
        "priority": "Low",
        "completion_percent": 0,
        "last_modified": "Never",
        "decision": None,
        "checklist_json": None,
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "Gujarat Energy Transmission Corp",
        "state": "Gujarat",
        "tender_value": 22000000,
        "publish_date": "2026-06-10",
        "closing_date": "2026-06-27",
    },
    {
        "tender_id": "TND-AS-301",
        "title": "Assam Power Grid Distribution Line",
        "assigned_to": "*Unassigned*",
        "status": "New",
        "owner": "Admin",
        "priority": "High",
        "completion_percent": 0,
        "last_modified": None,
        "decision": None,
        "checklist_json": None,
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "Assam Power Distribution Co",
        "state": "Assam",
        "tender_value": 120000000,
        "publish_date": "2026-06-08",
        "closing_date": "2026-06-25",
    },
    {
        "tender_id": "TND-MH-704",
        "title": "MMRDA Metro Line Bridge Works",
        "assigned_to": "Siddharth Jain (Analyst)",
        "status": "Under Review",
        "owner": "Analyst",
        "priority": "High",
        "completion_percent": 0,
        "last_modified": None,
        "decision": None,
        "checklist_json": None,
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "Mumbai Metro Rail Corp",
        "state": "Maharashtra",
        "tender_value": 850000000,
        "publish_date": "2026-06-03",
        "closing_date": "2026-06-28",
    },
    {
        "tender_id": "TND-UP-412",
        "title": "UP PWD Expressway Bridge Rehab",
        "assigned_to": "Harshit Sharma (Analyst)",
        "status": "Assigned",
        "owner": "Analyst",
        "priority": "Medium",
        "completion_percent": 11,
        "last_modified": None,
        "decision": None,
        "checklist_json": json.dumps({
            "eligibility": {"registrationValid": True, "taxCompliance": False, "jvAlignment": False},
            "technical": {"experienceProof": False, "equipmentLedger": False},
            "financial": {"turnoverMet": False, "solvencyCertified": False},
            "emd": {"emdConformity": False, "feeWaiverMatch": False}
        }),
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "UP Public Works Department",
        "state": "Uttar Pradesh",
        "tender_value": 450000000,
        "publish_date": "2026-06-04",
        "closing_date": "2026-06-22",
    },
    {
        "tender_id": "TND-HR-908",
        "title": "Haryana State Highways Overlay",
        "assigned_to": "Siddharth Jain (Analyst)",
        "status": "Report Ready",
        "owner": "Client",
        "priority": "High",
        "completion_percent": 0,
        "last_modified": None,
        "decision": None,
        "checklist_json": None,
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "Haryana PWD (B&R)",
        "state": "Haryana",
        "tender_value": 31000000,
        "publish_date": "2026-06-06",
        "closing_date": "2026-06-15",
    },
    {
        "tender_id": "TND-WB-619",
        "title": "Kolkata Drainage Network Infiltration",
        "assigned_to": "*Unassigned*",
        "status": "New",
        "owner": "Admin",
        "priority": "Low",
        "completion_percent": 0,
        "last_modified": None,
        "decision": None,
        "checklist_json": None,
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "Kolkata Municipal Corp",
        "state": "West Bengal",
        "tender_value": 18000000,
        "publish_date": "2026-06-09",
        "closing_date": "2026-07-01",
    },
    {
        "tender_id": "TND-MP-512",
        "title": "Bhopal Smart City IT Command Center",
        "assigned_to": "Harshit Sharma (Analyst)",
        "status": "Under Review",
        "owner": "Analyst",
        "priority": "Medium",
        "completion_percent": 100,
        "last_modified": None,
        "decision": "Recommended",
        "checklist_json": json.dumps({
            "eligibility": {"registrationValid": True, "taxCompliance": True, "jvAlignment": True},
            "technical": {"experienceProof": True, "equipmentLedger": True},
            "financial": {"turnoverMet": True, "solvencyCertified": True},
            "emd": {"emdConformity": True, "feeWaiverMatch": True}
        }),
        "evaluation_submitted": True,
        "submitted_at": "12 Jun 2026 04:30 PM",
        "department": "Bhopal Smart City Development",
        "state": "Madhya Pradesh",
        "tender_value": 72000000,
        "publish_date": "2026-06-07",
        "closing_date": "2026-06-17",
    },
    {
        "tender_id": "TND-RJ-112",
        "title": "Jaipur Water Supply Pipeline Sweep",
        "assigned_to": "Siddharth Jain (Analyst)",
        "status": "Delivered",
        "owner": "Client",
        "priority": "Medium",
        "completion_percent": 0,
        "last_modified": None,
        "decision": None,
        "checklist_json": None,
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "PHED Rajasthan",
        "state": "Rajasthan",
        "tender_value": 64000000,
        "publish_date": "2026-05-20",
        "closing_date": "2026-06-10",
    },
    {
        "tender_id": "TND-DL-802",
        "title": "Delhi Metro Airport Line Track Ingest",
        "assigned_to": "Aman Sen (Analyst)",
        "status": "Closed",
        "owner": "Admin",
        "priority": "High",
        "completion_percent": 0,
        "last_modified": None,
        "decision": None,
        "checklist_json": None,
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "Delhi Metro Rail Corp",
        "state": "Delhi",
        "tender_value": 210000000,
        "publish_date": "2026-05-15",
        "closing_date": "2026-06-11",
    },
    {
        "tender_id": "TND-GJ-804",
        "title": "Gandhinagar Smart Power Solar Roofs",
        "assigned_to": "*Unassigned*",
        "status": "New",
        "owner": "Admin",
        "priority": "Low",
        "completion_percent": 0,
        "last_modified": None,
        "decision": None,
        "checklist_json": None,
        "evaluation_submitted": False,
        "submitted_at": None,
        "department": "Gujarat Power Dev Corp",
        "state": "Gujarat",
        "tender_value": 95000000,
        "publish_date": "2026-06-12",
        "closing_date": "2026-07-08",
    },
]

# ---------------------------------------------------------------------------
# AUDIT DOCUMENTS  (from erpState.ts DEFAULT_DOCS)
# ---------------------------------------------------------------------------
SEED_AUDIT_DOCS = [
    {"id": "1", "client": "Infrastructure Builders Pvt Ltd", "doc_type": "GST Certification", "file": "GST_27AAAAA1111A.pdf", "status": "Approved", "date": "Jun 10, 2026", "notes": "GSTIN verified against GST Portal registry.", "assigned_analyst": None, "verified_date": None},
    {"id": "2", "client": "Infrastructure Builders Pvt Ltd", "doc_type": "MSME Udyam Cert", "file": "UDYAM_MH_23_00.pdf", "status": "Pending", "date": "Jun 11, 2026", "notes": None, "assigned_analyst": None, "verified_date": None},
    {"id": "3", "client": "Infrastructure Builders Pvt Ltd", "doc_type": "Bank Solvency Certificate", "file": "SOLVENCY_2026.pdf", "status": "Under Review", "date": "Jun 12, 2026", "notes": None, "assigned_analyst": None, "verified_date": None},
    {"id": "4", "client": "BuildCon India Corp", "doc_type": "ISO 9001 Certificate", "file": "ISO_9001_Apex.pdf", "status": "Rejected", "date": "Jun 09, 2026", "notes": "ISO Certificate expired in Dec 2025.", "assigned_analyst": None, "verified_date": None},
]

# ---------------------------------------------------------------------------
# AUDIT LOGS  (from erpState.ts DEFAULT_AUDIT_LOGS)
# ---------------------------------------------------------------------------
SEED_AUDIT_LOGS = [
    {"id": "1", "client": "Infrastructure Builders Pvt Ltd", "doc_type": "GST Certification", "file": "GST_27AAAAA1111A.pdf", "status": "Approved", "assigned_analyst": "Siddharth Jain (Analyst)", "verified_date": "Jun 10, 2026 14:15", "remarks": "GSTIN verified against GST Portal registry."},
    {"id": "2", "client": "BuildCon India Corp", "doc_type": "ISO 9001 Certificate", "file": "ISO_9001_Apex.pdf", "status": "Rejected", "assigned_analyst": "Aman Sen (Analyst)", "verified_date": "Jun 09, 2026 11:30", "remarks": "ISO Certificate expired in Dec 2025."},
]

# ---------------------------------------------------------------------------
# TEAM MEMBERS  (from erpState.ts DEFAULT_MEMBERS)
# ---------------------------------------------------------------------------
SEED_MEMBERS = [
    {"id": "1", "name": "Harshit Sharma", "email": "harshit@tendersathi.in", "role": "Manager", "status": "Active"},
    {"id": "2", "name": "Siddharth Jain", "email": "siddharth@tendersathi.in", "role": "Bid Manager", "status": "Active"},
    {"id": "3", "name": "Rohan Varma", "email": "rohan@tendersathi.in", "role": "Editor", "status": "Active"},
    {"id": "4", "name": "Aman Sen", "email": "aman@tendersathi.in", "role": "Viewer", "status": "Pending Invite"},
]

# ---------------------------------------------------------------------------
# NOTIFICATIONS  (from erpState.ts DEFAULT_NOTIFICATIONS)
# ---------------------------------------------------------------------------
SEED_NOTIFICATIONS = [
    {"id": "admin-1", "type": "Document Expiring", "title": "Client MSME Certification Expiring", "body": "Infrastructure Builders Pvt Ltd MSME document expires in 15 days.", "date": "5 mins ago", "color": "border-amber-100 bg-amber-50/20 text-amber-600"},
    {"id": "admin-2", "type": "Subscription Renewal", "title": "Subscription Renewal Processed", "body": "Client BuildCon India Corp renewed plan INV-2026-004.", "date": "1 hour ago", "color": "border-emerald-100 bg-emerald-50/20 text-emerald-600"},
    {"id": "admin-3", "type": "Tender Published", "title": "Rajasthan WRD Canal Notice Ingested", "body": "State crawler indexed 112 Cr work notification successfully.", "date": "2 hours ago", "color": "border-blue-100 bg-blue-50/20 text-blue-600"},
    {"id": "analyst-1", "type": "Tender Closing", "title": "Assigned Tender Closing Soon", "body": "TND-RJ-892 (Canal Rehab) closes in 48 hours. Compliance audit required.", "date": "10 mins ago", "color": "border-rose-100 bg-rose-50/20 text-rose-500"},
    {"id": "analyst-2", "type": "Document Expiring", "title": "Client MSME Cert Submitted for Audit", "body": "Verify Udyam registry ID credentials for EMD fee waiver match.", "date": "45 mins ago", "color": "border-amber-100 bg-amber-50/20 text-amber-600"},
]

# ---------------------------------------------------------------------------
# ACTIVITIES  (from erpState.ts DEFAULT_ACTIVITIES)
# ---------------------------------------------------------------------------
SEED_ACTIVITIES = [
    {"id": "a1", "time": "10 mins ago", "user_name": "Siddharth Jain", "action": "Moved TND-RJ-892 to Under Review", "tender_id": "TND-RJ-892"},
    {"id": "a2", "time": "1 hour ago", "user_name": "System Pipeline", "action": "Ingested GETCO Grid Substation notice", "tender_id": "TND-GJ-551"},
    {"id": "a3", "time": "2 hours ago", "user_name": "Aman Sen", "action": "Submitted compliance checklist for TND-DL-104", "tender_id": "TND-DL-104"},
    {"id": "a4", "time": "1 day ago", "user_name": "Harshit Sharma", "action": "Updated subscriber parameters for Infrastructure Builders", "tender_id": "General"},
]

# ---------------------------------------------------------------------------
# ADMIN SETTINGS  (from erpState.ts DEFAULT_ADMIN_SETTINGS)
# ---------------------------------------------------------------------------
SEED_ADMIN_SETTINGS = {
    "threshold": 500000,
    "frequency": "daily",
    "retention": 90,
    "updated_at": "13 Jun 2026 12:00 PM",
}

# ---------------------------------------------------------------------------
# CLIENT REQUESTS  (from ClientRequests.tsx DEFAULT_CLIENT_REQUESTS)
# ---------------------------------------------------------------------------
SEED_CLIENT_REQUESTS = [
    {
        "id": "cr-1",
        "tender_id": "TND-RJ-892",
        "client_name": "Infrastructure Builders Pvt Ltd",
        "request_type": "EMD Waiver Check",
        "question": "We noticed there is a 2% EMD fee waiver for MSME registered bidders. Can you verify if our NIC codes match the required water infrastructure work category?",
        "created_at": "12 Jun 2026 09:30 AM",
        "status": "Pending",
        "assigned_analyst": "Harshit Sharma (Analyst)",
        "answer": None,
        "answered_at": None,
    },
    {
        "id": "cr-2",
        "tender_id": "TND-UP-412",
        "client_name": "BuildCon India Corp",
        "request_type": "JV Eligibility",
        "question": "We want to partner as a joint venture with a local UP Class-B contractor. Please check if the JV agreement format satisfies UP PWD compliance rules.",
        "created_at": "11 Jun 2026 02:15 PM",
        "status": "Resolved",
        "assigned_analyst": "Harshit Sharma (Analyst)",
        "answer": "Verified. The JV format satisfies Section 14.2 of the UP PWD tender guidelines provided the lead partner holds at least 51% equity share.",
        "answered_at": "11 Jun 2026 05:45 PM",
    },
    {
        "id": "cr-3",
        "tender_id": "TND-DL-104",
        "client_name": "Infrastructure Builders Pvt Ltd",
        "request_type": "Technical Bid Review",
        "question": "Please audit our technical work history ledger to confirm if our previous hospital project satisfies the CPWD experience clause.",
        "created_at": "10 Jun 2026 11:00 AM",
        "status": "Resolved",
        "assigned_analyst": "Harshit Sharma (Analyst)",
        "answer": "Confirmed. The 15 Crore renovation project completed in 2024 meets the requirement of 'similar work worth 40% of estimated value'.",
        "answered_at": "10 Jun 2026 03:00 PM",
    },
]

# ---------------------------------------------------------------------------
# PRE-BID QUERIES  (from PreBidQueries.tsx DEFAULT_QUERIES)
# ---------------------------------------------------------------------------
SEED_PREBID_QUERIES = [
    {
        "id": "q-1",
        "tender_id": "TND-RJ-892",
        "question": "Clause 4.2: Experience in lining works of Chambal Canal - Request waiver of JV experience limits.",
        "created_by": "Harshit Sharma (Analyst)",
        "created_at": "12 Jun 2026 11:20 AM",
        "status": "Submitted",
        "answer": "Awaiting corrigendum publication from Water Resources Department.",
    },
    {
        "id": "q-2",
        "tender_id": "TND-DL-104",
        "question": "Technical Specs Page 18: Confirm if ISO 14501 environmental certification is mandatory at technical submission stage.",
        "created_by": "Harshit Sharma (Analyst)",
        "created_at": "10 Jun 2026 04:15 PM",
        "status": "Answered",
        "answer": "Confirmed. Corrigendum issued by CPWD on Jun 11 stating ISO is optional.",
    },
]

# ---------------------------------------------------------------------------
# BILLING PLANS  (from BillingCenter.tsx PLANS)
# ---------------------------------------------------------------------------
SEED_BILLING_PLANS = [
    {"name": "TenderSathi Growth Starter", "rate": 4999, "max_portals": 3, "max_storage": 2.0, "max_reviews": 5, "max_members": 2},
    {"name": "TenderSathi Enterprise Standard", "rate": 12500, "max_portals": 10, "max_storage": 5.0, "max_reviews": 15, "max_members": 5},
    {"name": "TenderSathi Enterprise Premium", "rate": 24500, "max_portals": 20, "max_storage": 15.0, "max_reviews": 50, "max_members": 15},
]

# ---------------------------------------------------------------------------
# BILLING INVOICES  (from BillingCenter.tsx invoiceList)
# ---------------------------------------------------------------------------
SEED_BILLING_INVOICES = [
    {"invoice_id": "INV-2026-004", "client_username": "demo_client", "date": "May 28, 2026", "amount": 12500, "status": "Paid"},
    {"invoice_id": "INV-2026-003", "client_username": "demo_client", "date": "Apr 28, 2026", "amount": 12500, "status": "Paid"},
    {"invoice_id": "INV-2026-002", "client_username": "demo_client", "date": "Mar 28, 2026", "amount": 12500, "status": "Paid"},
]

# Default current plan assignment
SEED_CURRENT_PLANS = [
    {"username": "demo_client", "plan_name": "TenderSathi Enterprise Standard"},
]

# ---------------------------------------------------------------------------
# COMPETITOR PROFILES  (from CompetitorAnalysis.tsx)
# ---------------------------------------------------------------------------
SEED_COMPETITORS = [
    {"id": "comp-1", "name": "Apex Infrastructure Ltd", "contracts_won": 14, "bid_success_rate": 42.0, "average_margin": 8.5, "recent_wins": 2, "status": "Active Bidder", "color": "#3b82f6"},
    {"id": "comp-2", "name": "L&T Heavy Engineering", "contracts_won": 52, "bid_success_rate": 58.0, "average_margin": 12.0, "recent_wins": 4, "status": "High Priority Rival", "color": "#f43f5e"},
    {"id": "comp-3", "name": "Global Paving Corp", "contracts_won": 8, "bid_success_rate": 31.0, "average_margin": 6.2, "recent_wins": 0, "status": "Active Bidder", "color": "#94a3b8"},
]

# ---------------------------------------------------------------------------
# PRE-BID CALENDAR EVENTS  (from TenderCalendar.tsx hardcoded event)
# ---------------------------------------------------------------------------
SEED_PREBID_CALENDAR_EVENTS = [
    {"id": "cal-1", "tender_id": "TND-DL-104", "title": "Delhi CPWD Renovations Pre-Bid Meeting", "event_date": "2026-06-18", "event_time": "11:00"},
]

# ---------------------------------------------------------------------------
# COMPANY PROFILE  (from CompanyProfile.tsx INITIAL_PROFILE_STATE)
# ---------------------------------------------------------------------------
SEED_COMPANY_PROFILE = {
    "username": "demo_client",
    "profile": {
        "name": "Infrastructure Builders Pvt Ltd",
        "website": "https://infrabuilders.in",
        "email": "contact@infrabuilders.in",
        "secondaryEmail": "tender-cell@infrabuilders.in",
        "phone": "+91 22 2456 7890",
        "incorporationYear": "2014",
        "companyType": "Private Limited",
        "domain": "Civil Infrastructure & Utility Works",
        "address": "Building 4B, Sector 7, Bandra Kurla Complex, Mumbai, MH - 400051",
        "description": "A leading engineering, procurement, and construction (EPC) company specializing in highway construction, canal rehabilitation, water treatment plants, and smart infrastructure across India.",
        "experience": "12",
        "gst": "27AAAAA1111A1Z1",
        "pan": "AAAAA1111A",
        "msme": "MSME-MH-2023-00123",
        "msmeStatus": "Micro",
        "epf": "MH/BAN/0012345/000",
        "esic": "31000123450000101",
        "iso9001": True,
        "iso14001": True,
        "iso45001": False,
        "financials": [
            {"year": "FY 2021-22", "turnover": 280000000, "netWorth": 110000000, "profit": 31000000},
            {"year": "FY 2022-23", "turnover": 340000000, "netWorth": 135000000, "profit": 42000000},
            {"year": "FY 2023-24", "turnover": 400000000, "netWorth": 160000000, "profit": 50000000},
            {"year": "FY 2024-25", "turnover": 450000000, "netWorth": 180000000, "profit": 55800000},
        ],
        "projects": [
            {"id": "proj-1", "title": "Smart Roads Package A", "client": "Mumbai Metropolitan Region Dev Authority", "sector": "Infrastructure", "value": 22.0, "completionPercent": 100, "location": "Maharashtra", "completionYear": "2024", "certificateUploaded": True},
            {"id": "proj-2", "title": "Rajasthan Irrigation Canal Concrete Lining", "client": "Water Resources Department Jaipur", "sector": "Water Supply", "value": 35.5, "completionPercent": 100, "location": "Rajasthan", "completionYear": "2023", "certificateUploaded": True},
            {"id": "proj-3", "title": "Elevated Metro Viaduct Structure", "client": "Delhi Metro Rail Corporation", "sector": "Infrastructure", "value": 68.0, "completionPercent": 80, "location": "Delhi", "completionYear": "2026", "certificateUploaded": False},
            {"id": "proj-4", "title": "Integrated Water Treatment Facility", "client": "PHED Haryana", "sector": "Water Supply", "value": 18.2, "completionPercent": 100, "location": "Haryana", "completionYear": "2025", "certificateUploaded": True},
        ],
        "documents": [
            {"id": "doc-1", "name": "GST Registration Certificate", "type": "GST Certification", "status": "Approved", "uploadedAt": "2026-06-10", "expiryDate": "N/A", "verifiedBy": "Analyst Siddharth J.", "version": "v1.2", "fileSize": "1.4 MB"},
            {"id": "doc-2", "name": "Permanent Account Number (PAN)", "type": "PAN Card", "status": "Approved", "uploadedAt": "2026-06-10", "expiryDate": "N/A", "verifiedBy": "Analyst Siddharth J.", "version": "v1.0", "fileSize": "0.8 MB"},
            {"id": "doc-3", "name": "MSME Udyam Certificate", "type": "MSME Registration", "status": "Under Review", "uploadedAt": "2026-06-11", "expiryDate": "N/A", "verifiedBy": "Pending Analyst Audit", "version": "v2.1", "fileSize": "2.1 MB"},
            {"id": "doc-4", "name": "Audited Balance Sheet (FY24-25)", "type": "Financial Audit", "status": "Approved", "uploadedAt": "2026-06-12", "expiryDate": "N/A", "verifiedBy": "Analyst Harshit S.", "version": "v1.0", "fileSize": "4.8 MB"},
            {"id": "doc-5", "name": "ISO 9001:2015 Quality Certificate", "type": "Quality Certification", "status": "Approved", "uploadedAt": "2026-06-05", "expiryDate": "2026-07-14", "verifiedBy": "Analyst Team", "version": "v3.0", "fileSize": "1.2 MB"},
            {"id": "doc-6", "name": "Bank Solvency Certificate", "type": "Financial Audit", "status": "Under Review", "uploadedAt": "2026-06-12", "expiryDate": "2026-06-30", "verifiedBy": "Analyst Harshit S.", "version": "v1.0", "fileSize": "1.9 MB"},
        ],
        "activities": [],
    }
}

# ---------------------------------------------------------------------------
# CMS CONTENT — FeaturesGrid  (from FeaturesGrid.tsx)
# ---------------------------------------------------------------------------
SEED_CMS_FEATURES = [
    {"title": "Tender Search", "desc": "Search across 10+ state portals and central directories instantly in a single query.", "iconName": "Search", "color": "text-blue-600 bg-blue-50 border-blue-200"},
    {"title": "Tender Intelligence Engine", "desc": "Automatically evaluate experience parameters and compliance thresholds with high-precision match scores.", "iconName": "TrendingUp", "color": "text-emerald-600 bg-emerald-50 border-emerald-200"},
    {"title": "Document Vault", "desc": "Organize client documents, solvency certificates, and tax compliance indices in a secure portal.", "iconName": "FolderOpen", "color": "text-indigo-600 bg-indigo-50 border-indigo-200"},
    {"title": "Deadline Tracker", "desc": "Never miss a critical date. Active alert schedules track bid submission thresholds.", "iconName": "Calendar", "color": "text-amber-600 bg-amber-50 border-amber-200"},
    {"title": "Analyst Support", "desc": "Designated analysts review bid criteria, check checklists, and write recommendations.", "iconName": "Users", "color": "text-purple-600 bg-purple-50 border-purple-200"},
    {"title": "Reports & Insights", "desc": "Review detailed valuation logs, risk indexes, and recommendation ratios dynamically.", "iconName": "BarChart3", "color": "text-slate-700 bg-slate-100 border-slate-200"},
]

# ---------------------------------------------------------------------------
# CMS CONTENT — RoleShowcase  (from RoleShowcase.tsx)
# ---------------------------------------------------------------------------
SEED_CMS_ROLES = [
    {"id": "client", "label": "Client Workspace", "iconName": "Users", "desc": "For Contractors & Vendors", "details": "Discover tenders that match your capabilities instantly, track critical deadlines on a unified calendar, organize audit-ready documents, and receive live analyst match briefs."},
    {"id": "analyst", "label": "Analyst Workspace", "iconName": "BarChart3", "desc": "For Vetting & Compliance Agents", "details": "Designate and review bids in the queue, run checklists verifying bidder solvency, check joint-venture documents, write recommendation briefs, and lock evaluations."},
    {"id": "admin", "label": "Admin Portal", "iconName": "ShieldCheck", "desc": "For System Control & Scrapers", "details": "Audit platform performance indices, manage scraper operation schedules, update directories, monitor data integrity values, and review audit history logs."},
]

# ---------------------------------------------------------------------------
# CMS CONTENT — WorkflowSection  (from WorkflowSection.tsx)
# ---------------------------------------------------------------------------
SEED_CMS_WORKFLOW_STEPS = [
    {"num": "01", "title": "Tender Discovered", "desc": "Crawford crawlers index federal & state directories automatically.", "iconName": "Search", "color": "text-blue-600 bg-blue-50 border-blue-200"},
    {"num": "02", "title": "Analyst Review", "desc": "Assigned to specialized compliance analysts for vetting.", "iconName": "ShieldAlert", "color": "text-indigo-600 bg-indigo-50 border-indigo-200"},
    {"num": "03", "title": "Compliance Check", "desc": "Structured checklist audits check eligibility & solvency.", "iconName": "FileCheck2", "color": "text-purple-600 bg-purple-50 border-purple-200"},
    {"num": "04", "title": "Recommendation", "desc": "Mark recommended with matching index score analysis.", "iconName": "BadgeCheck", "color": "text-emerald-600 bg-emerald-50 border-emerald-200"},
    {"num": "05", "title": "Bid Tracking", "desc": "Monitor deadlines and audit logs inside client index.", "iconName": "CalendarRange", "color": "text-slate-700 bg-slate-100 border-slate-200"},
]

# ---------------------------------------------------------------------------
# CMS CONTENT — DashboardPreview  (from DashboardPreview.tsx)
# ---------------------------------------------------------------------------
SEED_CMS_DASHBOARD_PREVIEW = {
    "demo_username": "Harshit",
    "sidebar": {
        "client": [
            {"name": "Client Dashboard", "iconName": "LayoutDashboard", "active": True},
            {"name": "Tender Search", "iconName": "Search"},
            {"name": "My Applications", "iconName": "FileText"},
            {"name": "Deadline Tracker", "iconName": "Calendar"},
            {"name": "My Documents", "iconName": "FolderOpen"},
        ],
        "analyst": [
            {"name": "Analyst Dashboard", "iconName": "LayoutDashboard", "active": True},
            {"name": "Assigned Tenders", "iconName": "FileText"},
            {"name": "Tender Analysis", "iconName": "BarChart3"},
            {"name": "Document Review", "iconName": "ShieldCheck"},
            {"name": "Profile Settings", "iconName": "Settings"},
        ],
        "admin": [
            {"name": "Admin Dashboard", "iconName": "LayoutDashboard", "active": True},
            {"name": "Tender Workflows", "iconName": "FolderOpen"},
            {"name": "Scrapers Config", "iconName": "Database"},
            {"name": "User Directory", "iconName": "Users"},
            {"name": "System Settings", "iconName": "Settings"},
        ],
    },
    "client_view": {
        "kpis": [
            {"label": "New Opportunities", "value": "66 Tenders", "iconName": "TrendingUp", "color": "emerald"},
            {"label": "High Match Rating", "value": "8 Opportunities", "iconName": "CheckCircle2", "color": "blue"},
        ],
        "recommendation_banner": {
            "match_score": "92%",
            "title": "Jaipur Water Pipeline Sweeping & Main Works",
            "covenants": "Bidder satisfies all physical capabilities & turnover conditions. Bid submission advised.",
        },
        "top_tenders": [
            {"title": "Supply of saplings of Tree plants at 4 Zones", "dept": "GMC Dept", "match": "90%", "state": "Gujarat"},
            {"title": "Delhi Airport Line Track Infiltration works", "dept": "DMRC", "match": "88%", "state": "Delhi"},
        ],
        "application_tracker": [
            {"title": "Rajasthan Canal Rehabilitation Works", "status": "Under Review", "statusColor": "purple"},
            {"title": "CPWD Delhi Hospital Renovations", "status": "Report Ready", "statusColor": "emerald"},
        ],
    },
    "analyst_view": {
        "kpis": [
            {"label": "Assigned", "value": "4 Tenders", "color": "slate"},
            {"label": "Locked", "value": "2 Audited", "color": "emerald"},
            {"label": "High Risk", "value": "1 Alert", "color": "rose"},
        ],
        "active_checklist": {
            "tender_id": "TND-RJ-892",
            "items": [
                {"label": "Registration Valid", "passed": True},
                {"label": "Experience Verified", "passed": True},
                {"label": "JV Covenants Issue", "passed": False},
                {"label": "Turnover Verified", "passed": True},
            ],
            "remark": "Recommend with caveats. Bidder lacks JV local address records; require manual upload check.",
        },
        "dossier_preview": [
            {"name": "MSME Udyam Cert", "status": "Awaiting Audit", "statusColor": "amber"},
            {"name": "Bank Solvency Cert", "status": "Under Review", "statusColor": "purple"},
        ],
    },
    "admin_view": {
        "kpis": [
            {"label": "Total Crawled", "value": "3,275 Tenders", "color": "slate"},
            {"label": "Data Integrity Score", "value": "99.8% Perfect", "color": "emerald"},
        ],
        "scraper_statuses": [
            {"name": "CPWD Delhi Scraper", "status": "Active Ingestion", "color": "emerald"},
            {"name": "Rajasthan WRD Scraper", "status": "Active Ingestion", "color": "emerald"},
            {"name": "Gujarat GETCO Scraper", "status": "Idle / Synced", "color": "slate"},
        ],
        "log_lines": [
            "[CRAWLER] Crawled 12 opportunities from PWD Maharashtra",
            "[PARSER] Extracted ₹ 85 Cr road project details successfully",
            "[INTEGRITY] Checked hashes: 99.8% integrity score validated",
        ],
    },
}

# ---------------------------------------------------------------------------
# CMS CONTENT — StatsSection company names  (from StatsSection.tsx)
# ---------------------------------------------------------------------------
SEED_CMS_COMPANY_LOGOS = [
    {"name": "Apex Infra"},
    {"name": "Vanguard Civil"},
    {"name": "Core Engg"},
    {"name": "Vertex Group"},
    {"name": "Matrix Builders"},
]
