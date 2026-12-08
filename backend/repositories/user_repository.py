import logging
from database.db_manager import DBManager

logger = logging.getLogger("TenderSystem.UserRepository")

class UserRepository:
    def __init__(self, db_manager: DBManager):
        self.db_manager = db_manager

    def get_user_by_email(self, email: str):
        if not email:
            return None
        clean_email = email.strip().lower()
        try:
            with self.db_manager._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "SELECT id, full_name, email, password_hash, role, is_verified FROM users WHERE LOWER(TRIM(email)) = %s",
                    (clean_email,)
                )
                row = cur.fetchone()
                if row:
                    return {
                        "id": row[0],
                        "full_name": row[1],
                        "email": row[2],
                        "password_hash": row[3],
                        "role": row[4],
                        "is_verified": row[5]
                    }
                return None
        except Exception as e:
            logger.error(f"Error fetching user by email: {e}")
            return None

    def create_user(self, full_name: str, email: str, password_hash: str, role: str):
        if not email:
            return None
        clean_email = email.strip().lower()
        clean_name = full_name.strip() if full_name else "User"
        try:
            with self.db_manager._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "INSERT INTO users (full_name, email, password_hash, role, is_verified) VALUES (%s, %s, %s, %s, %s) RETURNING id",
                    (clean_name, clean_email, password_hash, role, False)
                )
                user_id = cur.fetchone()[0]
                return user_id
        except Exception as e:
            logger.error(f"Error creating user: {e}")
            return None

    def save_otp(self, email: str, otp_code: str, expires_at) -> None:
        if not email:
            return
        clean_email = email.strip().lower()
        try:
            with self.db_manager._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE users SET otp_code = %s, otp_expires_at = %s WHERE LOWER(TRIM(email)) = %s",
                    (otp_code, expires_at, clean_email)
                )
        except Exception as e:
            logger.error(f"Error saving OTP for {clean_email}: {e}")

    def get_otp_data(self, email: str):
        if not email:
            return None
        clean_email = email.strip().lower()
        try:
            with self.db_manager._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "SELECT otp_code, otp_expires_at, is_verified, full_name FROM users WHERE LOWER(TRIM(email)) = %s",
                    (clean_email,)
                )
                row = cur.fetchone()
                if row:
                    return {
                        "otp_code": row[0],
                        "otp_expires_at": row[1],
                        "is_verified": row[2],
                        "full_name": row[3],
                    }
                return None
        except Exception as e:
            logger.error(f"Error fetching OTP data for {clean_email}: {e}")
            return None

    def mark_user_verified(self, email: str) -> None:
        if not email:
            return
        clean_email = email.strip().lower()
        try:
            with self.db_manager._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE users SET is_verified = TRUE, otp_code = NULL, otp_expires_at = NULL WHERE LOWER(TRIM(email)) = %s",
                    (clean_email,)
                )
        except Exception as e:
            logger.error(f"Error marking user verified for {clean_email}: {e}")

    def get_all_users(self):
        try:
            with self.db_manager._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "SELECT id, full_name, email, role, is_verified, created_at FROM users ORDER BY id"
                )
                cols = [d[0] for d in cur.description]
                return [dict(zip(cols, row)) for row in cur.fetchall()]
        except Exception as e:
            logger.error(f"Error fetching all users: {e}")
            return []

    def update_password(self, email: str, new_password_hash: str) -> bool:
        if not email:
            return False
        clean_email = email.strip().lower()
        try:
            with self.db_manager._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE users SET password_hash = %s, otp_code = NULL, otp_expires_at = NULL WHERE LOWER(TRIM(email)) = %s",
                    (new_password_hash, clean_email)
                )
                return True
        except Exception as e:
            logger.error(f"Error updating password for {clean_email}: {e}")
            return False

    def update_user_status(self, user_id: int, is_verified: bool):
        try:
            with self.db_manager._connection() as conn:
                cur = conn.cursor()
                cur.execute(
                    "UPDATE users SET is_verified = %s WHERE id = %s",
                    (is_verified, user_id)
                )
        except Exception as e:
            logger.error(f"Error updating user status: {e}")
