"""
dependencies.py — Shared FastAPI dependency providers.
Single source of truth for DB and repository injection across all routers.
"""
import os
import secrets
from functools import lru_cache
from typing import Optional


from database.db_manager import DBManager
from repositories.tender_repository import TenderRepository
from repositories.user_repository import UserRepository
from repositories.erp_repository import ERPRepository
from repositories.system_repository import SystemRepository
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from utils.auth_utils import SECRET_KEY, ALGORITHM
import jwt

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")
# auto_error=False: lets require_admin_or_scrape_secret fall through to the
# secret check below when no Bearer token is present, instead of 401ing early.
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

# Static secret for unattended triggers (external cron) that can't hold a 7-day JWT.
SCRAPE_TRIGGER_SECRET = os.environ.get("SCRAPE_TRIGGER_SECRET")

@lru_cache(maxsize=1)
def get_db() -> DBManager:
    """Single shared DBManager instance (one connection pool for the whole process)."""
    return DBManager()

def get_repository() -> TenderRepository:
    return TenderRepository(get_db())

def get_user_repository() -> UserRepository:
    return UserRepository(get_db())

def get_erp_repository() -> ERPRepository:
    return ERPRepository(get_db())

def get_system_repository() -> SystemRepository:
    return SystemRepository(get_db())

def get_current_user(token: str = Depends(oauth2_scheme), user_repo: UserRepository = Depends(get_user_repository)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception
    
    user = user_repo.get_user_by_email(email)
    if user is None:
        raise credentials_exception
    if not user.get("is_verified"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email not verified. Please complete OTP verification.",
        )
    return user


def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "Admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Admin role required."
        )
    return user


def require_admin_or_scrape_secret(
    x_scrape_secret: Optional[str] = Header(default=None, alias="X-Scrape-Secret"),
    token: Optional[str] = Depends(oauth2_scheme_optional),
    user_repo: UserRepository = Depends(get_user_repository),
) -> dict:
    """Admin JWT, or a static secret for unattended triggers (e.g. an external cron job)."""
    env_secret = os.environ.get("SCRAPE_TRIGGER_SECRET")
    if env_secret and x_scrape_secret and secrets.compare_digest(x_scrape_secret, env_secret):
        return {"email": "scrape-cron", "role": "Admin"}
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return require_admin(get_current_user(token, user_repo))


def require_analyst_or_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") not in {"Analyst", "Admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Analyst or Admin role required."
        )
    return user


def require_client_or_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") not in {"Client", "Admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Client or Admin role required."
        )
    return user

