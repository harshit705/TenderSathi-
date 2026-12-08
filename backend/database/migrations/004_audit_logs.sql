-- 004_audit_logs.sql
-- Create audit_logs table for tracking admin/destructive actions

CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    action VARCHAR(50) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    record_id VARCHAR(255),
    performed_by VARCHAR(255) DEFAULT 'system',
    old_data JSONB,
    new_data JSONB,
    source VARCHAR(100) DEFAULT 'api',
    ip_address VARCHAR(45),
    request_id VARCHAR(100)
);
