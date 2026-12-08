import os
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from schemas.auth_schema import (
    UserCreate, Token,
    OTPSendRequest, OTPVerifyRequest, OTPResponse,
    ForgotPasswordRequest, ResetPasswordRequest,
)
from schemas.erp_schema import UserStatusUpdate
from repositories.user_repository import UserRepository
from dependencies import get_user_repository, get_current_user
from utils.auth_utils import get_password_hash, verify_password, create_access_token, generate_otp
from utils.email_utils import send_otp_email, send_password_reset_email

OTP_EXPIRY_MINUTES = int(os.environ.get("OTP_EXPIRY_MINUTES", "15"))
OTP_RESEND_COOLDOWN_SECONDS = 60

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _issue_otp_for_user(email: str, full_name: str, repo: UserRepository) -> bool:
    """Generate, save, and email an OTP for email verification. Returns True if email was sent."""
    otp = generate_otp()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=OTP_EXPIRY_MINUTES)
    repo.save_otp(email, otp, expires_at)
    return send_otp_email(email, otp, full_name)


def _issue_otp_for_password_reset(email: str, full_name: str, repo: UserRepository) -> bool:
    """Generate, save, and email an OTP for password reset. Returns True if email was sent."""
    otp = generate_otp()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=OTP_EXPIRY_MINUTES)
    repo.save_otp(email, otp, expires_at)
    return send_password_reset_email(email, otp, full_name)


@router.post("/register")
def register(user_in: UserCreate, repo: UserRepository = Depends(get_user_repository)):
    existing_user = repo.get_user_by_email(user_in.email)
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed_password = get_password_hash(user_in.password)
    user_id = repo.create_user(user_in.full_name, user_in.email, hashed_password, user_in.role)
    if not user_id:
        raise HTTPException(status_code=500, detail="Failed to create user")

    sent = _issue_otp_for_user(user_in.email, user_in.full_name, repo)
    if not sent:
        # SMTP not configured — auto-verify so the user can log in immediately
        repo.mark_user_verified(user_in.email)
        user = repo.get_user_by_email(user_in.email)
        access_token = create_access_token(data={"sub": user["email"], "role": user["role"]})
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user,
        }

    return {"message": "Registration successful. A verification code has been sent to your email.", "email": user_in.email}


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), repo: UserRepository = Depends(get_user_repository)):
    user = repo.get_user_by_email(form_data.username)
    if not user or not verify_password(form_data.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user["is_verified"]:
        _issue_otp_for_user(user["email"], user["full_name"], repo)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email not verified. A new verification code has been sent to your email.",
            headers={"X-Needs-OTP": "true", "X-OTP-Email": user["email"]},
        )

    access_token = create_access_token(data={"sub": user["email"], "role": user["role"]})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user,
    }


@router.post("/send-otp", response_model=OTPResponse)
def send_otp(body: OTPSendRequest, repo: UserRepository = Depends(get_user_repository)):
    user = repo.get_user_by_email(body.email)
    if not user:
        return OTPResponse(message="If that email is registered, a code has been sent.")

    otp_data = repo.get_otp_data(body.email)
    if otp_data and otp_data.get("otp_expires_at"):
        expires_at = otp_data["otp_expires_at"]
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        issued_at = expires_at - timedelta(minutes=OTP_EXPIRY_MINUTES)
        if isinstance(issued_at, datetime) and (datetime.now(timezone.utc) - issued_at).total_seconds() < OTP_RESEND_COOLDOWN_SECONDS:
            raise HTTPException(
                status_code=429,
                detail=f"Please wait {OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting a new code.",
            )

    sent = _issue_otp_for_user(body.email, user["full_name"], repo)
    if not sent:
        raise HTTPException(status_code=503, detail="Email delivery is not configured on this server.")

    return OTPResponse(
        message="Verification code sent to your email.",
        expires_in_seconds=OTP_EXPIRY_MINUTES * 60,
    )


@router.post("/verify-otp", response_model=Token)
def verify_otp(body: OTPVerifyRequest, repo: UserRepository = Depends(get_user_repository)):
    otp_data = repo.get_otp_data(body.email)
    if not otp_data:
        raise HTTPException(status_code=400, detail="No account found for this email.")

    stored_otp     = otp_data.get("otp_code")
    otp_expires_at = otp_data.get("otp_expires_at")

    if not stored_otp:
        raise HTTPException(status_code=400, detail="No pending verification code found. Please request a new one.")

    if otp_expires_at:
        if otp_expires_at.tzinfo is None:
            otp_expires_at = otp_expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > otp_expires_at:
            raise HTTPException(status_code=400, detail="Verification code has expired. Please request a new one.")

    if stored_otp != body.otp_code:
        raise HTTPException(status_code=400, detail="Invalid verification code.")

    repo.mark_user_verified(body.email)

    user = repo.get_user_by_email(body.email)
    access_token = create_access_token(data={"sub": user["email"], "role": user["role"]})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user,
    }


@router.post("/forgot-password", response_model=OTPResponse)
def forgot_password(body: ForgotPasswordRequest, repo: UserRepository = Depends(get_user_repository)):
    user = repo.get_user_by_email(body.email)
    if not user:
        # Return same response to prevent email enumeration
        return OTPResponse(message="If that email is registered, a password reset code has been sent.")

    otp_data = repo.get_otp_data(body.email)
    if otp_data and otp_data.get("otp_expires_at"):
        expires_at = otp_data["otp_expires_at"]
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        issued_at = expires_at - timedelta(minutes=OTP_EXPIRY_MINUTES)
        if isinstance(issued_at, datetime) and (datetime.now(timezone.utc) - issued_at).total_seconds() < OTP_RESEND_COOLDOWN_SECONDS:
            raise HTTPException(
                status_code=429,
                detail=f"Please wait {OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting a new code.",
            )

    sent = _issue_otp_for_password_reset(body.email, user["full_name"], repo)
    if not sent:
        raise HTTPException(status_code=503, detail="Email delivery is not configured on this server. Contact your administrator.")

    return OTPResponse(
        message="Password reset code sent to your email.",
        expires_in_seconds=OTP_EXPIRY_MINUTES * 60,
    )


@router.post("/reset-password")
def reset_password(body: ResetPasswordRequest, repo: UserRepository = Depends(get_user_repository)):
    otp_data = repo.get_otp_data(body.email)
    if not otp_data:
        raise HTTPException(status_code=400, detail="No account found for this email.")

    stored_otp     = otp_data.get("otp_code")
    otp_expires_at = otp_data.get("otp_expires_at")

    if not stored_otp:
        raise HTTPException(status_code=400, detail="No pending reset code found. Please request a new one.")

    if otp_expires_at:
        if otp_expires_at.tzinfo is None:
            otp_expires_at = otp_expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > otp_expires_at:
            raise HTTPException(status_code=400, detail="Reset code has expired. Please request a new one.")

    if stored_otp != body.otp_code:
        raise HTTPException(status_code=400, detail="Invalid reset code.")

    new_hash = get_password_hash(body.new_password)
    ok = repo.update_password(body.email, new_hash)
    if not ok:
        raise HTTPException(status_code=500, detail="Failed to update password. Please try again.")

    # Ensure account is verified after a successful password reset
    repo.mark_user_verified(body.email)

    return {"message": "Password reset successfully. You can now log in with your new password."}


@router.post("/verify")
def verify_token(current_user: dict = Depends(get_current_user)):
    return {"success": True, "user": current_user}


@router.post("/logout")
def logout(current_user: dict = Depends(get_current_user)):
    return {"message": "Logged out successfully"}


@router.get("/users")
def get_all_users(
    current_user: dict = Depends(get_current_user),
    repo: UserRepository = Depends(get_user_repository),
):
    if current_user["role"] != "Admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    users = repo.get_all_users()
    return {"success": True, "data": users}


@router.put("/users/{user_id}/status")
def update_user_status(
    user_id: int,
    body: UserStatusUpdate,
    current_user: dict = Depends(get_current_user),
    repo: UserRepository = Depends(get_user_repository),
):
    if current_user["role"] != "Admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    repo.update_user_status(user_id, body.is_verified)
    return {"success": True, "message": "User status updated"}
