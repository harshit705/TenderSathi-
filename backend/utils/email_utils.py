import smtplib
import ssl
import os
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

logger = logging.getLogger("TenderSystem.EmailUtils")

SMTP_HOST     = os.environ.get("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT     = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER     = os.environ.get("SMTP_USER", "")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
FROM_EMAIL    = os.environ.get("SMTP_FROM_EMAIL", SMTP_USER)
FROM_NAME     = os.environ.get("SMTP_FROM_NAME", "TenderSathi")


def send_password_reset_email(to_email: str, otp_code: str, full_name: str) -> bool:
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "SMTP_USER or SMTP_PASSWORD not configured — skipping password reset email to %s.",
            to_email,
        )
        return False

    subject = "Reset Your TenderSathi Password"
    html_body = f"""
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #E2E8F0;overflow:hidden;">
          <tr>
            <td style="background:#081225;padding:28px 36px;">
              <table cellpadding="0" cellspacing="0">
                <tr>
                  <td style="background:#2563EB;border-radius:8px;width:36px;height:36px;text-align:center;vertical-align:middle;">
                    <span style="color:#ffffff;font-size:18px;font-weight:900;line-height:36px;">S</span>
                  </td>
                  <td style="padding-left:12px;color:#ffffff;font-size:16px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;">
                    TenderSathi
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 36px 24px;">
              <p style="margin:0 0 8px;font-size:20px;font-weight:800;color:#0F172A;">Reset your password</p>
              <p style="margin:0 0 28px;font-size:14px;color:#64748B;line-height:1.6;">
                Hi {full_name}, use the code below to reset your TenderSathi password.
                This code expires in <strong>15 minutes</strong>.
              </p>
              <div style="background:#F1F5F9;border:2px dashed #CBD5E1;border-radius:10px;padding:28px;text-align:center;margin-bottom:28px;">
                <span style="font-size:42px;font-weight:900;letter-spacing:12px;color:#0F172A;font-family:'Courier New',monospace;">
                  {otp_code}
                </span>
              </div>
              <p style="margin:0 0 8px;font-size:12px;color:#94A3B8;line-height:1.6;">
                <strong style="color:#EF4444;">Do not share this code</strong> with anyone.
              </p>
              <p style="margin:0;font-size:12px;color:#94A3B8;">
                If you did not request a password reset, you can safely ignore this email. Your password will not change.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:20px 36px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#94A3B8;">
                &copy; 2026 TenderSathi · Procurement Intelligence Platform
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"]    = f"{FROM_NAME} <{FROM_EMAIL}>"
    msg["To"]      = to_email
    msg.attach(MIMEText(html_body, "html"))

    try:
        context = ssl.create_default_context()
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.ehlo()
            server.starttls(context=context)
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(FROM_EMAIL, to_email, msg.as_string())
        logger.info("Password reset email sent successfully to %s", to_email)
        return True
    except smtplib.SMTPAuthenticationError:
        logger.error("SMTP authentication failed — check SMTP_USER / SMTP_PASSWORD in .env")
        return False
    except Exception as e:
        logger.error("Failed to send password reset email to %s: %s", to_email, e)
        return False


def send_otp_email(to_email: str, otp_code: str, full_name: str) -> bool:
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "SMTP_USER or SMTP_PASSWORD not configured — skipping OTP email to %s. "
            "Set SMTP_USER and SMTP_PASSWORD in .env to enable email delivery.",
            to_email,
        )
        return False

    subject = "Your TenderSathi Verification Code"
    html_body = f"""
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F8FAFC;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #E2E8F0;overflow:hidden;">

          <!-- Header -->
          <tr>
            <td style="background:#081225;padding:28px 36px;">
              <table cellpadding="0" cellspacing="0">
                <tr>
                  <td style="background:#2563EB;border-radius:8px;width:36px;height:36px;text-align:center;vertical-align:middle;">
                    <span style="color:#ffffff;font-size:18px;font-weight:900;line-height:36px;">S</span>
                  </td>
                  <td style="padding-left:12px;color:#ffffff;font-size:16px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;">
                    TenderSathi
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 36px 24px;">
              <p style="margin:0 0 8px;font-size:20px;font-weight:800;color:#0F172A;">Verify your email address</p>
              <p style="margin:0 0 28px;font-size:14px;color:#64748B;line-height:1.6;">
                Hi {full_name}, use the code below to complete your TenderSathi registration.
                This code expires in <strong>15 minutes</strong>.
              </p>

              <!-- OTP box -->
              <div style="background:#F1F5F9;border:2px dashed #CBD5E1;border-radius:10px;padding:28px;text-align:center;margin-bottom:28px;">
                <span style="font-size:42px;font-weight:900;letter-spacing:12px;color:#0F172A;font-family:'Courier New',monospace;">
                  {otp_code}
                </span>
              </div>

              <p style="margin:0 0 8px;font-size:12px;color:#94A3B8;line-height:1.6;">
                <strong style="color:#EF4444;">Do not share this code</strong> with anyone.
                TenderSathi will never ask for your OTP via phone or chat.
              </p>
              <p style="margin:0;font-size:12px;color:#94A3B8;">
                If you didn't create a TenderSathi account, you can safely ignore this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:20px 36px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#94A3B8;">
                &copy; 2026 TenderSathi · Procurement Intelligence Platform
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
"""

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"]    = f"{FROM_NAME} <{FROM_EMAIL}>"
    msg["To"]      = to_email
    msg.attach(MIMEText(html_body, "html"))

    try:
        context = ssl.create_default_context()
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.ehlo()
            server.starttls(context=context)
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.sendmail(FROM_EMAIL, to_email, msg.as_string())
        logger.info("OTP email sent successfully to %s", to_email)
        return True
    except smtplib.SMTPAuthenticationError:
        logger.error("SMTP authentication failed — check SMTP_USER / SMTP_PASSWORD in .env")
        return False
    except Exception as e:
        logger.error("Failed to send OTP email to %s: %s", to_email, e)
        return False
