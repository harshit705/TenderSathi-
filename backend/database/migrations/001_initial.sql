-- 001_initial.sql
-- Initial base schema for all existing tables in TenderSathi

CREATE TABLE IF NOT EXISTS tenders (
    tender_id VARCHAR(255) PRIMARY KEY,
    state VARCHAR(255) NOT NULL,
    department TEXT NOT NULL,
    title TEXT NOT NULL,
    publish_date DATE NOT NULL,
    closing_date DATE NOT NULL,
    opening_date DATE,
    tender_value DOUBLE PRECISION,
    emd TEXT,
    status TEXT,
    location TEXT,
    pdf_link TEXT,
    details_link TEXT,
    source_website TEXT NOT NULL,
    scraped_at TEXT NOT NULL,
    tender_category VARCHAR(255) NOT NULL,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    work_description TEXT,
    eligibility TEXT,
    contract_type VARCHAR(100),
    tender_type VARCHAR(100),
    product_category VARCHAR(255),
    tender_fee VARCHAR(100),
    emd_percentage VARCHAR(50),
    bid_validity_days VARCHAR(50),
    period_of_work_days VARCHAR(50),
    pincode VARCHAR(20)
);

CREATE TABLE IF NOT EXISTS scraper_logs (
    id SERIAL PRIMARY KEY,
    run_id TEXT NOT NULL,
    portal_name TEXT NOT NULL,
    status TEXT NOT NULL,
    run_time TIMESTAMP NOT NULL,
    records_found INTEGER DEFAULT 0,
    records_upserted INTEGER DEFAULT 0,
    failed_rows INTEGER DEFAULT 0,
    duration_seconds REAL,
    error_message TEXT
);

CREATE TABLE IF NOT EXISTS support_tickets (
    ticket_id VARCHAR(255) PRIMARY KEY,
    client_username VARCHAR(255) NOT NULL,
    subject TEXT NOT NULL,
    category VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Open',
    created_date VARCHAR(100) NOT NULL,
    reply TEXT,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'Client',
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    otp_code VARCHAR(6),
    otp_expires_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS erp_tenders (
    tender_id VARCHAR(255) PRIMARY KEY,
    title TEXT,
    assigned_to TEXT DEFAULT '*Unassigned*',
    status TEXT DEFAULT 'New',
    owner TEXT DEFAULT 'Admin',
    priority TEXT DEFAULT 'Medium',
    completion_percent INTEGER DEFAULT 0,
    last_modified TEXT,
    decision TEXT,
    checklist_json TEXT,
    evaluation_submitted BOOLEAN DEFAULT FALSE,
    submitted_at TEXT,
    department TEXT,
    state TEXT,
    tender_value BIGINT,
    publish_date TEXT,
    closing_date TEXT
);

CREATE TABLE IF NOT EXISTS erp_audit_docs (
    id VARCHAR(255) PRIMARY KEY,
    client TEXT,
    doc_type TEXT,
    file TEXT,
    status TEXT DEFAULT 'Pending',
    date TEXT,
    notes TEXT,
    assigned_analyst TEXT,
    verified_date TEXT
);

CREATE TABLE IF NOT EXISTS erp_audit_logs (
    id VARCHAR(255) PRIMARY KEY,
    client TEXT,
    doc_type TEXT,
    file TEXT,
    status TEXT,
    assigned_analyst TEXT,
    verified_date TEXT,
    remarks TEXT
);

CREATE TABLE IF NOT EXISTS erp_members (
    id VARCHAR(255) PRIMARY KEY,
    name TEXT,
    email TEXT,
    role TEXT DEFAULT 'Viewer',
    status TEXT DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS erp_notifications (
    id VARCHAR(255) PRIMARY KEY,
    type TEXT,
    title TEXT,
    body TEXT,
    date TEXT,
    color TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS erp_activities (
    id VARCHAR(255) PRIMARY KEY,
    time TEXT,
    user_name TEXT,
    action TEXT,
    tender_id TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS erp_admin_settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    threshold INTEGER DEFAULT 500000,
    frequency TEXT DEFAULT 'daily',
    retention INTEGER DEFAULT 90,
    updated_at TEXT
);

CREATE TABLE IF NOT EXISTS client_requests (
    id VARCHAR(255) PRIMARY KEY,
    tender_id TEXT,
    client_name TEXT,
    request_type TEXT,
    question TEXT,
    created_at TEXT,
    status TEXT DEFAULT 'Pending',
    assigned_analyst TEXT,
    answer TEXT,
    answered_at TEXT
);

CREATE TABLE IF NOT EXISTS prebid_queries (
    id VARCHAR(255) PRIMARY KEY,
    tender_id TEXT,
    question TEXT,
    created_by TEXT,
    created_at TEXT,
    status TEXT DEFAULT 'Draft',
    answer TEXT
);

CREATE TABLE IF NOT EXISTS billing_plans (
    name VARCHAR(255) PRIMARY KEY,
    rate INTEGER,
    max_portals INTEGER,
    max_storage REAL,
    max_reviews INTEGER,
    max_members INTEGER
);

CREATE TABLE IF NOT EXISTS billing_invoices (
    invoice_id VARCHAR(255) PRIMARY KEY,
    client_username TEXT,
    date TEXT,
    amount INTEGER,
    status TEXT DEFAULT 'Paid'
);

CREATE TABLE IF NOT EXISTS user_current_plans (
    username VARCHAR(255) PRIMARY KEY,
    plan_name TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS company_profiles (
    username VARCHAR(255) PRIMARY KEY,
    profile_json TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS competitor_profiles (
    id VARCHAR(255) PRIMARY KEY,
    name TEXT,
    contracts_won INTEGER DEFAULT 0,
    bid_success_rate REAL DEFAULT 0.0,
    average_margin REAL DEFAULT 0.0,
    recent_wins INTEGER DEFAULT 0,
    status TEXT DEFAULT 'Active',
    color TEXT
);

CREATE TABLE IF NOT EXISTS login_events (
    id SERIAL PRIMARY KEY,
    username TEXT,
    duration_minutes REAL DEFAULT 0.0,
    logged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cms_content (
    id SERIAL PRIMARY KEY,
    content_type VARCHAR(100),
    sort_order INTEGER DEFAULT 0,
    data_json TEXT,
    UNIQUE(content_type, sort_order)
);

CREATE TABLE IF NOT EXISTS prebid_calendar_events (
    id VARCHAR(255) PRIMARY KEY,
    tender_id TEXT,
    title TEXT,
    event_date TEXT,
    event_time TEXT
);
