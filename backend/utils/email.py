import aiosmtplib
from email.message import EmailMessage
from config.settings import settings


def _has_smtp_credentials() -> bool:
    return bool(settings.SMTP_USER and settings.SMTP_USER.strip() and settings.SMTP_PASSWORD and settings.SMTP_PASSWORD.strip())


async def send_email(to: str, subject: str, html_body: str, dev_note: str = "") -> None:
    if not _has_smtp_credentials():
        print(f"\n[EMAIL DEV FALLBACK] To: {to} | Subject: {subject}")
        if dev_note:
            print(f"[EMAIL DEV FALLBACK] {dev_note}")
        else:
            print(html_body)
        return

    from_addr = settings.SMTP_FROM_EMAIL.strip() or settings.EMAIL_FROM.strip() or settings.SMTP_USER.strip()
    msg = EmailMessage()
    msg["From"] = from_addr
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(html_body, subtype="html")

    use_implicit_tls = settings.SMTP_PORT == 465
    await aiosmtplib.send(
        msg,
        hostname=settings.SMTP_HOST,
        port=settings.SMTP_PORT,
        username=settings.SMTP_USER,
        password=settings.SMTP_PASSWORD,
        use_tls=use_implicit_tls,
        start_tls=not use_implicit_tls,
        timeout=15.0,
    )


async def send_otp_email(to: str, name: str, otp: str) -> None:
    html = f"""
    <div style="font-family:sans-serif;max-width:480px;margin:auto">
      <h2 style="color:#059669">GrowMore — Verify your email</h2>
      <p>Hi {name},</p>
      <p>Use the OTP below to verify your GrowMore account. It expires in <strong>2 minutes (120 seconds)</strong>.</p>
      <div style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#059669;padding:16px 0">{otp}</div>
      <p style="color:#6b7280;font-size:12px">If you didn't request this, ignore this email.</p>
    </div>
    """
    await send_email(to, "Your GrowMore verification OTP", html, dev_note=f"User OTP for {to}: {otp}")


async def send_admin_otp_email(to: str, name: str, otp: str) -> None:
    html = f"""
    <div style="font-family:sans-serif;max-width:500px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff">
      <div style="display:inline-block;padding:4px 10px;border-radius:9999px;background:#eff6ff;color:#1d4ed8;font-size:12px;font-weight:600;margin-bottom:12px">
        GrowMore Admin Console
      </div>
      <h2 style="color:#0f172a;margin:0 0 12px 0">Verify Your Administrator Account</h2>
      <p style="color:#334155;font-size:14px;line-height:1.6">Hi {name},</p>
      <p style="color:#334155;font-size:14px;line-height:1.6">
        Use the 6-digit verification code below to verify your email and complete your GrowMore administrator registration.
        <strong>OTP expires in 2 minutes (120 seconds).</strong>
      </p>
      <div style="margin:20px 0;padding:16px;text-align:center;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;font-size:34px;font-weight:700;letter-spacing:10px;color:#2563eb;font-family:monospace">
        {otp}
      </div>
      <p style="color:#b91c1c;font-size:12px;font-weight:600;line-height:1.5">
        Security warning: Never share this OTP with anyone. GrowMore staff will never ask for this code.
      </p>
      <p style="color:#64748b;font-size:12px;line-height:1.5">
        If you did not attempt to create an administrator account on GrowMore, please ignore this email.
      </p>
    </div>
    """
    await send_email(
        to,
        "GrowMore – Admin Email Verification",
        html,
        dev_note=f"ADMIN SIGNUP OTP for {to}: {otp} (Expires in 2 minutes)",
    )
