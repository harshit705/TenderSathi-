"""
seed_db.py — Idempotent database seeder.
Run once (safe to re-run): python backend/database/seed_db.py
Inserts all demo/seed data. Uses ON CONFLICT DO NOTHING everywhere.
"""
import sys
import os
import json
import logging

# Ensure the backend package root is on sys.path when run directly
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(message)s")
logger = logging.getLogger("seed_db")

from database.db_manager import DBManager
from database.seed_data import (
    SEED_ERP_TENDERS, SEED_AUDIT_DOCS, SEED_AUDIT_LOGS,
    SEED_MEMBERS, SEED_NOTIFICATIONS, SEED_ACTIVITIES,
    SEED_ADMIN_SETTINGS, SEED_CLIENT_REQUESTS, SEED_PREBID_QUERIES,
    SEED_BILLING_PLANS, SEED_BILLING_INVOICES, SEED_CURRENT_PLANS,
    SEED_COMPETITORS, SEED_PREBID_CALENDAR_EVENTS,
    SEED_COMPANY_PROFILE,
    SEED_CMS_FEATURES, SEED_CMS_ROLES, SEED_CMS_WORKFLOW_STEPS,
    SEED_CMS_DASHBOARD_PREVIEW, SEED_CMS_COMPANY_LOGOS,
)


def seed_erp_tenders(conn):
    cur = conn.cursor()
    for t in SEED_ERP_TENDERS:
        cur.execute(
            """INSERT INTO erp_tenders
               (tender_id, title, assigned_to, status, owner, priority,
                completion_percent, last_modified, decision, checklist_json,
                evaluation_submitted, submitted_at, department, state,
                tender_value, publish_date, closing_date)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (tender_id) DO NOTHING""",
            (
                t["tender_id"], t["title"], t["assigned_to"], t["status"],
                t["owner"], t["priority"], t["completion_percent"],
                t["last_modified"], t["decision"], t["checklist_json"],
                t["evaluation_submitted"], t["submitted_at"],
                t["department"], t["state"], t["tender_value"],
                t["publish_date"], t["closing_date"],
            ),
        )
    logger.info(f"Seeded {len(SEED_ERP_TENDERS)} ERP tenders.")


def seed_audit_docs(conn):
    cur = conn.cursor()
    for d in SEED_AUDIT_DOCS:
        cur.execute(
            """INSERT INTO erp_audit_docs
               (id, client, doc_type, file, status, date, notes,
                assigned_analyst, verified_date)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (d["id"], d["client"], d["doc_type"], d["file"], d["status"],
             d["date"], d["notes"], d["assigned_analyst"], d["verified_date"]),
        )
    logger.info(f"Seeded {len(SEED_AUDIT_DOCS)} audit docs.")


def seed_audit_logs(conn):
    cur = conn.cursor()
    for l in SEED_AUDIT_LOGS:
        cur.execute(
            """INSERT INTO erp_audit_logs
               (id, client, doc_type, file, status,
                assigned_analyst, verified_date, remarks)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (l["id"], l["client"], l["doc_type"], l["file"], l["status"],
             l["assigned_analyst"], l["verified_date"], l["remarks"]),
        )
    logger.info(f"Seeded {len(SEED_AUDIT_LOGS)} audit log entries.")


def seed_members(conn):
    cur = conn.cursor()
    for m in SEED_MEMBERS:
        cur.execute(
            """INSERT INTO erp_members (id, name, email, role, status)
               VALUES (%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (m["id"], m["name"], m["email"], m["role"], m["status"]),
        )
    logger.info(f"Seeded {len(SEED_MEMBERS)} ERP members.")


def seed_notifications(conn):
    cur = conn.cursor()
    for n in SEED_NOTIFICATIONS:
        cur.execute(
            """INSERT INTO erp_notifications (id, type, title, body, date, color)
               VALUES (%s,%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (n["id"], n["type"], n["title"], n["body"], n["date"], n["color"]),
        )
    logger.info(f"Seeded {len(SEED_NOTIFICATIONS)} notifications.")


def seed_activities(conn):
    cur = conn.cursor()
    for a in SEED_ACTIVITIES:
        cur.execute(
            """INSERT INTO erp_activities (id, time, user_name, action, tender_id)
               VALUES (%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (a["id"], a["time"], a["user_name"], a["action"], a["tender_id"]),
        )
    logger.info(f"Seeded {len(SEED_ACTIVITIES)} activity entries.")


def seed_admin_settings(conn):
    s = SEED_ADMIN_SETTINGS
    cur = conn.cursor()
    cur.execute(
        """INSERT INTO erp_admin_settings
           (id, threshold, frequency, retention, updated_at)
           VALUES (1, %s, %s, %s, %s)
           ON CONFLICT (id) DO NOTHING""",
        (s["threshold"], s["frequency"], s["retention"], s["updated_at"]),
    )
    logger.info("Seeded admin settings.")


def seed_client_requests(conn):
    cur = conn.cursor()
    for r in SEED_CLIENT_REQUESTS:
        cur.execute(
            """INSERT INTO client_requests
               (id, tender_id, client_name, request_type, question,
                created_at, status, assigned_analyst, answer, answered_at)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (r["id"], r["tender_id"], r["client_name"], r["request_type"],
             r["question"], r["created_at"], r["status"],
             r["assigned_analyst"], r["answer"], r["answered_at"]),
        )
    logger.info(f"Seeded {len(SEED_CLIENT_REQUESTS)} client requests.")


def seed_prebid_queries(conn):
    cur = conn.cursor()
    for q in SEED_PREBID_QUERIES:
        cur.execute(
            """INSERT INTO prebid_queries
               (id, tender_id, question, created_by, created_at, status, answer)
               VALUES (%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (q["id"], q["tender_id"], q["question"], q["created_by"],
             q["created_at"], q["status"], q["answer"]),
        )
    logger.info(f"Seeded {len(SEED_PREBID_QUERIES)} pre-bid queries.")


def seed_billing_plans(conn):
    cur = conn.cursor()
    for p in SEED_BILLING_PLANS:
        cur.execute(
            """INSERT INTO billing_plans
               (name, rate, max_portals, max_storage, max_reviews, max_members)
               VALUES (%s,%s,%s,%s,%s,%s)
               ON CONFLICT (name) DO NOTHING""",
            (p["name"], p["rate"], p["max_portals"], p["max_storage"],
             p["max_reviews"], p["max_members"]),
        )
    logger.info(f"Seeded {len(SEED_BILLING_PLANS)} billing plans.")


def seed_billing_invoices(conn):
    cur = conn.cursor()
    for inv in SEED_BILLING_INVOICES:
        cur.execute(
            """INSERT INTO billing_invoices
               (invoice_id, client_username, date, amount, status)
               VALUES (%s,%s,%s,%s,%s)
               ON CONFLICT (invoice_id) DO NOTHING""",
            (inv["invoice_id"], inv["client_username"], inv["date"],
             inv["amount"], inv["status"]),
        )
    logger.info(f"Seeded {len(SEED_BILLING_INVOICES)} billing invoices.")


def seed_current_plans(conn):
    cur = conn.cursor()
    for cp in SEED_CURRENT_PLANS:
        cur.execute(
            """INSERT INTO user_current_plans (username, plan_name)
               VALUES (%s,%s)
               ON CONFLICT (username) DO NOTHING""",
            (cp["username"], cp["plan_name"]),
        )
    logger.info(f"Seeded {len(SEED_CURRENT_PLANS)} current plan assignments.")


def seed_competitors(conn):
    cur = conn.cursor()
    for c in SEED_COMPETITORS:
        cur.execute(
            """INSERT INTO competitor_profiles
               (id, name, contracts_won, bid_success_rate,
                average_margin, recent_wins, status, color)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (c["id"], c["name"], c["contracts_won"], c["bid_success_rate"],
             c["average_margin"], c["recent_wins"], c["status"], c["color"]),
        )
    logger.info(f"Seeded {len(SEED_COMPETITORS)} competitor profiles.")


def seed_calendar_events(conn):
    cur = conn.cursor()
    for e in SEED_PREBID_CALENDAR_EVENTS:
        cur.execute(
            """INSERT INTO prebid_calendar_events
               (id, tender_id, title, event_date, event_time)
               VALUES (%s,%s,%s,%s,%s)
               ON CONFLICT (id) DO NOTHING""",
            (e["id"], e["tender_id"], e["title"], e["event_date"], e["event_time"]),
        )
    logger.info(f"Seeded {len(SEED_PREBID_CALENDAR_EVENTS)} calendar events.")


def seed_company_profile(conn):
    cur = conn.cursor()
    cur.execute(
        """INSERT INTO company_profiles (username, profile_json)
           VALUES (%s,%s)
           ON CONFLICT (username) DO NOTHING""",
        (
            SEED_COMPANY_PROFILE["username"],
            json.dumps(SEED_COMPANY_PROFILE["profile"]),
        ),
    )
    logger.info("Seeded company profile for demo_client.")


def seed_cms_content(conn):
    cur = conn.cursor()

    cms_batches = [
        ("feature", SEED_CMS_FEATURES),
        ("role", SEED_CMS_ROLES),
        ("workflow_step", SEED_CMS_WORKFLOW_STEPS),
        ("company_logo", SEED_CMS_COMPANY_LOGOS),
    ]
    total = 0
    for content_type, items in cms_batches:
        for idx, item in enumerate(items):
            cur.execute(
                """INSERT INTO cms_content (content_type, sort_order, data_json)
                   VALUES (%s,%s,%s)
                   ON CONFLICT (content_type, sort_order) DO NOTHING""",
                (content_type, idx, json.dumps(item)),
            )
            total += 1

    # Dashboard preview is a single JSON blob at sort_order=0
    cur.execute(
        """INSERT INTO cms_content (content_type, sort_order, data_json)
           VALUES (%s,%s,%s)
           ON CONFLICT (content_type, sort_order) DO NOTHING""",
        ("dashboard_preview", 0, json.dumps(SEED_CMS_DASHBOARD_PREVIEW)),
    )
    total += 1

    logger.info(f"Seeded {total} CMS content rows.")


def main():
    logger.info("Connecting to database and initializing tables...")
    db = DBManager()

    logger.info("Seeding data...")
    with db._connection() as conn:
        seed_erp_tenders(conn)
        seed_audit_docs(conn)
        seed_audit_logs(conn)
        seed_members(conn)
        seed_notifications(conn)
        seed_activities(conn)
        seed_admin_settings(conn)
        seed_client_requests(conn)
        seed_prebid_queries(conn)
        seed_billing_plans(conn)
        seed_billing_invoices(conn)
        seed_current_plans(conn)
        seed_competitors(conn)
        seed_calendar_events(conn)
        seed_company_profile(conn)
        seed_cms_content(conn)

    logger.info("All seed data inserted successfully.")


if __name__ == "__main__":
    main()
