"""
create_admin.py — One-time script to seed the first Admin user.

Usage (from project root):
    python scripts/create_admin.py \
        --email admin@tendersathi.com \
        --password "SecurePass1" \
        --name "TenderSathi Admin"

Requires the same .env as the backend (TENDER_PG_* vars).
"""
import argparse
import os
import sys
from pathlib import Path

# Allow importing backend modules
BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

# Load .env from project root if python-dotenv is available
try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except ImportError:
    pass


def main():
    parser = argparse.ArgumentParser(description="Create a TenderSathi Admin user.")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--password", required=True, help="Admin password (min 8 chars, 1 uppercase, 1 number)")
    parser.add_argument("--name", required=True, help="Admin full name")
    args = parser.parse_args()

    # Validate password strength (matches backend schema)
    import re
    pw = args.password
    if len(pw) < 8 or not re.search(r"[A-Z]", pw) or not re.search(r"\d", pw):
        print("ERROR: Password must be at least 8 characters and contain at least one uppercase letter and one number.")
        sys.exit(1)

    from database.db_manager import DBManager
    from repositories.user_repository import UserRepository
    from utils.auth_utils import get_password_hash

    db = DBManager()
    repo = UserRepository(db)

    existing = repo.get_user_by_email(args.email)
    if existing:
        if existing["role"] == "Admin":
            print(f"Admin with email '{args.email}' already exists (id={existing['id']}).")
        else:
            print(f"ERROR: A user with email '{args.email}' already exists with role '{existing['role']}'.")
            sys.exit(1)
        return

    hashed = get_password_hash(args.password)
    user_id = repo.create_user(args.name, args.email, hashed, "Admin")
    if not user_id:
        print("ERROR: Failed to create user. Check DB connection and TENDER_PG_* env vars.")
        sys.exit(1)

    repo.mark_user_verified(args.email)
    print(f"Admin user created successfully!")
    print(f"  ID   : {user_id}")
    print(f"  Name : {args.name}")
    print(f"  Email: {args.email}")
    print(f"  Role : Admin")
    print(f"\nYou can now log in at the TenderSathi frontend.")


if __name__ == "__main__":
    main()
