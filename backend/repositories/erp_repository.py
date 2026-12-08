"""
erp_repository.py — All ERP workflow, billing, CMS and analytics data access.
"""
import json
import logging
from database.db_manager import DBManager

logger = logging.getLogger("TenderSystem.ERPRepository")


def _row_to_dict(cur, row):
    cols = [d[0] for d in cur.description]
    return dict(zip(cols, row))


class ERPRepository:
    def __init__(self, db: DBManager):
        self.db = db

    # ------------------------------------------------------------------
    # ERP TENDERS
    # ------------------------------------------------------------------

    def get_all_erp_tenders(self):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT * FROM erp_tenders ORDER BY last_modified DESC NULLS LAST")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_all_erp_tenders: {e}")
            return []

    def upsert_erp_tender(self, tender_id: str, fields: dict):
        cols = list(fields.keys())
        vals = list(fields.values())
        set_clause = ", ".join(f"{c} = %s" for c in cols)
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    f"""INSERT INTO erp_tenders (tender_id, {", ".join(cols)})
                        VALUES (%s, {", ".join(["%s"] * len(cols))})
                        ON CONFLICT (tender_id) DO UPDATE SET {set_clause}""",
                    [tender_id] + vals + vals,
                )
        except Exception as e:
            logger.error(f"upsert_erp_tender: {e}")

    # ------------------------------------------------------------------
    # AUDIT DOCS
    # ------------------------------------------------------------------

    def get_audit_docs(self):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT * FROM erp_audit_docs ORDER BY date DESC")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_audit_docs: {e}")
            return []

    def create_audit_doc(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO erp_audit_docs
                       (id, client, doc_type, file, status, date, notes, assigned_analyst, verified_date)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (fields["id"], fields["client"], fields["doc_type"], fields["file"],
                     fields.get("status", "Pending"), fields["date"],
                     fields.get("notes"), fields.get("assigned_analyst"), fields.get("verified_date")),
                )
        except Exception as e:
            logger.error(f"create_audit_doc: {e}")

    def update_audit_doc(self, doc_id: str, fields: dict):
        cols = list(fields.keys())
        vals = list(fields.values())
        set_clause = ", ".join(f"{c} = %s" for c in cols)
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    f"UPDATE erp_audit_docs SET {set_clause} WHERE id = %s",
                    vals + [doc_id],
                )
        except Exception as e:
            logger.error(f"update_audit_doc: {e}")

    # ------------------------------------------------------------------
    # AUDIT LOGS
    # ------------------------------------------------------------------

    def get_audit_logs(self):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT * FROM erp_audit_logs ORDER BY id DESC")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_audit_logs: {e}")
            return []

    def create_audit_log(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO erp_audit_logs
                       (id, client, doc_type, file, status, assigned_analyst, verified_date, remarks)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (fields["id"], fields["client"], fields["doc_type"], fields["file"],
                     fields["status"], fields.get("assigned_analyst"), fields.get("verified_date"),
                     fields.get("remarks")),
                )
        except Exception as e:
            logger.error(f"create_audit_log: {e}")

    # ------------------------------------------------------------------
    # MEMBERS
    # ------------------------------------------------------------------

    def get_members(self):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT * FROM erp_members ORDER BY name")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_members: {e}")
            return []

    def create_member(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "INSERT INTO erp_members (id, name, email, role, status) VALUES (%s,%s,%s,%s,%s)",
                    (fields["id"], fields["name"], fields["email"],
                     fields.get("role", "Viewer"), fields.get("status", "Active")),
                )
        except Exception as e:
            logger.error(f"create_member: {e}")

    def update_member(self, member_id: str, fields: dict):
        cols = list(fields.keys())
        vals = list(fields.values())
        set_clause = ", ".join(f"{c} = %s" for c in cols)
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    f"UPDATE erp_members SET {set_clause} WHERE id = %s",
                    vals + [member_id],
                )
        except Exception as e:
            logger.error(f"update_member: {e}")

    def delete_member(self, member_id: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("DELETE FROM erp_members WHERE id = %s", (member_id,))
        except Exception as e:
            logger.error(f"delete_member: {e}")

    # ------------------------------------------------------------------
    # NOTIFICATIONS
    # ------------------------------------------------------------------

    def get_notifications(self, role_prefix: str = None):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                if role_prefix:
                    cur.execute(
                        "SELECT * FROM erp_notifications WHERE id LIKE %s ORDER BY created_at DESC",
                        (f"{role_prefix}%",),
                    )
                else:
                    cur.execute("SELECT * FROM erp_notifications ORDER BY created_at DESC")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_notifications: {e}")
            return []

    def create_notification(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO erp_notifications (id, type, title, body, date, color)
                       VALUES (%s,%s,%s,%s,%s,%s)""",
                    (fields["id"], fields["type"], fields["title"], fields["body"],
                     fields["date"], fields.get("color", "")),
                )
        except Exception as e:
            logger.error(f"create_notification: {e}")

    def delete_notification(self, notif_id: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("DELETE FROM erp_notifications WHERE id = %s", (notif_id,))
        except Exception as e:
            logger.error(f"delete_notification: {e}")

    # ------------------------------------------------------------------
    # ACTIVITIES
    # ------------------------------------------------------------------

    def get_activities(self, limit: int = 50):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "SELECT * FROM erp_activities ORDER BY created_at DESC LIMIT %s",
                    (limit,),
                )
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_activities: {e}")
            return []

    def create_activity(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO erp_activities (id, time, user_name, action, tender_id)
                       VALUES (%s,%s,%s,%s,%s)""",
                    (fields["id"], fields["time"], fields["user_name"],
                     fields["action"], fields.get("tender_id")),
                )
        except Exception as e:
            logger.error(f"create_activity: {e}")

    # ------------------------------------------------------------------
    # ADMIN SETTINGS
    # ------------------------------------------------------------------

    def get_admin_settings(self):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT * FROM erp_admin_settings WHERE id = 1")
                row = cur.fetchone()
                if row:
                    return _row_to_dict(cur, row)
                return {"id": 1, "threshold": 500000, "frequency": "daily", "retention": 90, "updated_at": None}
        except Exception as e:
            logger.error(f"get_admin_settings: {e}")
            return {"id": 1, "threshold": 500000, "frequency": "daily", "retention": 90, "updated_at": None}

    def update_admin_settings(self, threshold: int, frequency: str, retention: int):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """UPDATE erp_admin_settings
                       SET threshold=%s, frequency=%s, retention=%s,
                           updated_at=to_char(CURRENT_TIMESTAMP, 'DD Mon YYYY HH12:MI AM')
                       WHERE id = 1""",
                    (threshold, frequency, retention),
                )
        except Exception as e:
            logger.error(f"update_admin_settings: {e}")

    # ------------------------------------------------------------------
    # CLIENT REQUESTS
    # ------------------------------------------------------------------

    def get_client_requests(self, analyst_filter: str = None):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                if analyst_filter:
                    cur.execute(
                        "SELECT * FROM client_requests WHERE assigned_analyst = %s ORDER BY created_at DESC",
                        (analyst_filter,),
                    )
                else:
                    cur.execute("SELECT * FROM client_requests ORDER BY created_at DESC")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_client_requests: {e}")
            return []

    def create_client_request(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO client_requests
                       (id, tender_id, client_name, request_type, question,
                        created_at, status, assigned_analyst, answer, answered_at)
                       VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (fields["id"], fields["tender_id"], fields["client_name"],
                     fields["request_type"], fields["question"], fields["created_at"],
                     fields.get("status", "Pending"), fields.get("assigned_analyst"),
                     fields.get("answer"), fields.get("answered_at")),
                )
        except Exception as e:
            logger.error(f"create_client_request: {e}")

    def reply_to_client_request(self, request_id: str, answer: str, answered_at: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE client_requests SET answer=%s, answered_at=%s, status='Resolved' WHERE id=%s",
                    (answer, answered_at, request_id),
                )
        except Exception as e:
            logger.error(f"reply_to_client_request: {e}")

    # ------------------------------------------------------------------
    # PRE-BID QUERIES
    # ------------------------------------------------------------------

    def get_prebid_queries(self, analyst_filter: str = None):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                if analyst_filter:
                    cur.execute(
                        "SELECT * FROM prebid_queries WHERE created_by = %s ORDER BY created_at DESC",
                        (analyst_filter,),
                    )
                else:
                    cur.execute("SELECT * FROM prebid_queries ORDER BY created_at DESC")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_prebid_queries: {e}")
            return []

    def create_prebid_query(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO prebid_queries
                       (id, tender_id, question, created_by, created_at, status, answer)
                       VALUES (%s,%s,%s,%s,%s,%s,%s)""",
                    (fields["id"], fields["tender_id"], fields["question"],
                     fields["created_by"], fields["created_at"],
                     fields.get("status", "Draft"), fields.get("answer")),
                )
        except Exception as e:
            logger.error(f"create_prebid_query: {e}")

    # ------------------------------------------------------------------
    # BILLING
    # ------------------------------------------------------------------

    def get_billing_plans(self):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT * FROM billing_plans ORDER BY rate")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_billing_plans: {e}")
            return []

    def get_invoices(self, username: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "SELECT * FROM billing_invoices WHERE client_username = %s ORDER BY date DESC",
                    (username,),
                )
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_invoices: {e}")
            return []

    def create_invoice(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO billing_invoices (invoice_id, client_username, date, amount, status)
                       VALUES (%s,%s,%s,%s,%s)""",
                    (fields["invoice_id"], fields["client_username"], fields["date"],
                     fields["amount"], fields.get("status", "Paid")),
                )
        except Exception as e:
            logger.error(f"create_invoice: {e}")

    def get_current_plan(self, username: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "SELECT plan_name FROM user_current_plans WHERE username = %s",
                    (username,),
                )
                row = cur.fetchone()
                return row[0] if row else None
        except Exception as e:
            logger.error(f"get_current_plan: {e}")
            return None

    def set_current_plan(self, username: str, plan_name: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO user_current_plans (username, plan_name)
                       VALUES (%s,%s)
                       ON CONFLICT (username) DO UPDATE SET plan_name = EXCLUDED.plan_name,
                           updated_at = CURRENT_TIMESTAMP""",
                    (username, plan_name),
                )
        except Exception as e:
            logger.error(f"set_current_plan: {e}")

    # ------------------------------------------------------------------
    # COMPANY PROFILE
    # ------------------------------------------------------------------

    def get_company_profile(self, username: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "SELECT profile_json FROM company_profiles WHERE username = %s",
                    (username,),
                )
                row = cur.fetchone()
                if row and row[0]:
                    return json.loads(row[0])
                return None
        except Exception as e:
            logger.error(f"get_company_profile: {e}")
            return None

    def upsert_company_profile(self, username: str, profile_json: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO company_profiles (username, profile_json)
                       VALUES (%s,%s)
                       ON CONFLICT (username) DO UPDATE SET
                           profile_json = EXCLUDED.profile_json,
                           updated_at = CURRENT_TIMESTAMP""",
                    (username, profile_json),
                )
        except Exception as e:
            logger.error(f"upsert_company_profile: {e}")

    # ------------------------------------------------------------------
    # COMPETITORS
    # ------------------------------------------------------------------

    def get_competitors(self):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT * FROM competitor_profiles ORDER BY contracts_won DESC")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_competitors: {e}")
            return []

    # ------------------------------------------------------------------
    # ANALYTICS
    # ------------------------------------------------------------------

    def get_system_metrics_by_day(self):
        """Returns login counts grouped by weekday (0=Mon, 6=Sun). All 7 days always present."""
        days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        counts = {d: 0 for d in days}
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """SELECT TO_CHAR(logged_at, 'Dy') AS day, COUNT(*) AS cnt
                       FROM login_events
                       WHERE logged_at >= NOW() - INTERVAL '7 days'
                       GROUP BY day"""
                )
                for row in cur.fetchall():
                    abbrev = row[0][:3].title()
                    if abbrev in counts:
                        counts[abbrev] = int(row[1])
        except Exception as e:
            logger.error(f"get_system_metrics_by_day: {e}")
        return [{"day": d, "logins": counts[d]} for d in days]

    def get_revenue_by_month(self):
        """Returns monthly invoice totals for the last 6 months."""
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """SELECT TO_CHAR(TO_DATE(date, 'Mon DD, YYYY'), 'Mon YYYY') AS month,
                              SUM(amount) AS revenue
                       FROM billing_invoices
                       GROUP BY month
                       ORDER BY MIN(TO_DATE(date, 'Mon DD, YYYY')) DESC
                       LIMIT 6"""
                )
                return [{"month": r[0], "revenue": int(r[1])} for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_revenue_by_month: {e}")
            return []

    def get_crawl_rate_by_day(self):
        """Returns scraper records_upserted grouped by weekday."""
        days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        counts = {d: 0 for d in days}
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """SELECT TO_CHAR(run_time, 'Dy') AS day, SUM(records_upserted) AS cnt
                       FROM scraper_logs
                       WHERE run_time >= NOW() - INTERVAL '7 days'
                       GROUP BY day"""
                )
                for row in cur.fetchall():
                    abbrev = row[0][:3].title()
                    if abbrev in counts:
                        counts[abbrev] = int(row[1])
        except Exception as e:
            logger.error(f"get_crawl_rate_by_day: {e}")
        return [{"day": d, "count": counts[d]} for d in days]

    def record_login_event(self, username: str, duration_minutes: float = 0.0):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "INSERT INTO login_events (username, duration_minutes) VALUES (%s,%s)",
                    (username, duration_minutes),
                )
        except Exception as e:
            logger.error(f"record_login_event: {e}")

    # ------------------------------------------------------------------
    # CALENDAR EVENTS
    # ------------------------------------------------------------------

    def get_calendar_events(self):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute("SELECT * FROM prebid_calendar_events ORDER BY event_date")
                return [_row_to_dict(cur, r) for r in cur.fetchall()]
        except Exception as e:
            logger.error(f"get_calendar_events: {e}")
            return []

    def create_calendar_event(self, fields: dict):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO prebid_calendar_events (id, tender_id, title, event_date, event_time)
                       VALUES (%s,%s,%s,%s,%s)""",
                    (fields["id"], fields["tender_id"], fields["title"],
                     fields["event_date"], fields.get("event_time")),
                )
        except Exception as e:
            logger.error(f"create_calendar_event: {e}")

    # ------------------------------------------------------------------
    # CMS CONTENT
    # ------------------------------------------------------------------

    def get_cms_content(self, content_type: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "SELECT data_json FROM cms_content WHERE content_type = %s ORDER BY sort_order",
                    (content_type,),
                )
                rows = cur.fetchall()
                if not rows:
                    return []
                # For dashboard_preview (single blob), return the dict directly
                if content_type == "dashboard_preview":
                    return json.loads(rows[0][0]) if rows else {}
                return [json.loads(r[0]) for r in rows]
        except Exception as e:
            logger.error(f"get_cms_content: {e}")
            return []

    def upsert_cms_content(self, content_type: str, sort_order: int, data_json: str):
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    """INSERT INTO cms_content (content_type, sort_order, data_json)
                       VALUES (%s,%s,%s)
                       ON CONFLICT (content_type, sort_order) DO UPDATE
                           SET data_json = EXCLUDED.data_json""",
                    (content_type, sort_order, data_json),
                )
        except Exception as e:
            logger.error(f"upsert_cms_content: {e}")

    # ------------------------------------------------------------------
    # ERP BIDS (DATABASE BACKED BIDS WORKSPACE)
    # ------------------------------------------------------------------

    def get_erp_bids(self, user_id: int):
        """
        Fetches user bids joined with authoritative tender data from `tenders` table.
        Computes dynamic `days_left` on-the-fly and formats values.
        """
        query = """
            SELECT 
                b.id,
                b.tender_id,
                b.user_id,
                t.title,
                t.department,
                COALESCE(t.tender_value::text, 'N/A') AS value_raw,
                t.closing_date,
                t.tender_category AS category,
                t.state,
                b.stage,
                b.match_score,
                TO_CHAR(b.submitted_on, 'YYYY-MM-DD') AS submitted_on
            FROM erp_bids b
            JOIN tenders t ON b.tender_id = t.tender_id
            WHERE b.user_id = %s
            ORDER BY b.created_at DESC
        """
        try:
            with self.db._connection() as conn:
                cur = conn.cursor()
                cur.execute(query, (user_id,))
                rows = cur.fetchall()
                results = []
                from datetime import date
                today = date.today()
                for r in rows:
                    bid_id, tender_id, uid, title, dept, val_raw, closing_date, category, state, stage, match_score, submitted_on = r
                    
                    value_str = "₹" + str(val_raw) if val_raw != "N/A" else "N/A"
                    if val_raw != "N/A":
                        try:
                            val_num = float(val_raw)
                            if val_num >= 10000000:
                                value_str = f"₹{val_num / 10000000:.1f} Cr"
                            elif val_num >= 100000:
                                value_str = f"₹{val_num / 100000:.1f} L"
                            else:
                                value_str = f"₹{val_num:,.0f}"
                        except (ValueError, TypeError):
                            pass

                    days_left = 99
                    deadline_str = str(closing_date) if closing_date else ""
                    if closing_date:
                        try:
                            if isinstance(closing_date, date):
                                days_left = (closing_date - today).days
                            else:
                                from datetime import datetime
                                dt = datetime.strptime(str(closing_date), "%Y-%m-%d").date()
                                days_left = (dt - today).days
                        except Exception:
                            days_left = 99

                    normalized_stage = stage

                    results.append({
                        "id": bid_id,
                        "tender_id": tender_id,
                        "user_id": uid,
                        "title": title or "Untitled Tender",
                        "department": dept or "N/A",
                        "value": value_str,
                        "deadline": deadline_str,
                        "days_left": days_left,
                        "daysLeft": days_left,
                        "category": category or "Works",
                        "state": state or "N/A",
                        "stage": normalized_stage,
                        "match_score": match_score,
                        "matchScore": match_score,
                        "submitted_on": submitted_on or str(today),
                        "submittedOn": submitted_on or str(today),
                    })
                return results
        except Exception as e:
            logger.error(f"get_erp_bids: {e}")
            return []

    def get_erp_bid_by_id(self, bid_id: str, user_id: int):
        bids = self.get_erp_bids(user_id)
        for b in bids:
            if b["id"] == bid_id:
                return b
        return None

    def create_erp_bid(self, user_id: int, tender_id: str, stage: str = "applied", match_score: int = 75):
        """
        Creates a bid record tied to user_id and tender_id.
        Raises ValueError if tender does not exist or KeyError if duplicate exists.
        """
        with self.db._connection() as conn:
            cur = conn.cursor()
            cur.execute("SELECT tender_id FROM tenders WHERE tender_id = %s", (tender_id,))
            row = cur.fetchone()
            if not row:
                raise ValueError(f"Tender '{tender_id}' does not exist in database.")

            cur.execute("SELECT id FROM erp_bids WHERE user_id = %s AND tender_id = %s", (user_id, tender_id))
            dup = cur.fetchone()
            if dup:
                raise KeyError(f"Bid for tender '{tender_id}' already exists for this user.")

            clean_tender_id = tender_id.replace(" ", "_")[:100]
            bid_id = f"BID-{user_id}-{clean_tender_id}"
            
            clean_stage = stage.lower().strip()
            if clean_stage == "review":
                clean_stage = "under_review"

            cur.execute(
                """INSERT INTO erp_bids (id, tender_id, user_id, stage, match_score, submitted_on)
                   VALUES (%s, %s, %s, %s, %s, CURRENT_DATE)""",
                (bid_id, tender_id, user_id, clean_stage, match_score)
            )

        return self.get_erp_bid_by_id(bid_id, user_id)

    def update_erp_bid_stage(self, bid_id: str, user_id: int, new_stage: str):
        """
        Validates stage transition and updates bid stage for user.
        """
        clean_stage = new_stage.lower().strip()
        if clean_stage == "review":
            clean_stage = "under_review"

        VALID_STAGES = {"applied", "under_review", "review", "qualified", "awarded", "rejected"}
        if clean_stage not in VALID_STAGES:
            raise ValueError(f"Invalid stage '{new_stage}'. Must be one of {VALID_STAGES}")

        with self.db._connection() as conn:
            cur = conn.cursor()
            cur.execute("SELECT stage FROM erp_bids WHERE id = %s AND user_id = %s", (bid_id, user_id))
            row = cur.fetchone()
            if not row:
                raise PermissionError("Bid record not found or access denied.")

            current_stage = row[0]
            VALID_TRANSITIONS = {
                "applied": {"under_review", "review", "rejected"},
                "under_review": {"qualified", "rejected", "applied"},
                "review": {"qualified", "rejected", "applied"},
                "qualified": {"awarded", "rejected", "under_review", "review"},
                "awarded": {"qualified"},
                "rejected": {"applied", "under_review", "review"}
            }

            allowed = VALID_TRANSITIONS.get(current_stage, set())
            if clean_stage not in allowed and clean_stage != current_stage:
                raise ValueError(f"Invalid stage transition from '{current_stage}' to '{clean_stage}'.")

            cur.execute(
                "UPDATE erp_bids SET stage = %s, updated_at = CURRENT_TIMESTAMP WHERE id = %s AND user_id = %s",
                (clean_stage, bid_id, user_id)
            )

        return self.get_erp_bid_by_id(bid_id, user_id)

