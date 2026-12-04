from datetime import datetime, timezone
from typing import Any, Optional

INITIAL_ADMIN_SINGLETON_KEY = "INITIAL_ADMIN"


def utc_now() -> datetime:
    """Return the current timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


def _to_iso(value: Any) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()
    if isinstance(value, dict):
        date_val = value.get("date") or value.get("$date")
        if date_val is not None:
            return str(date_val)
    return str(value)


def admin_document(
    full_name: str,
    email: str,
    password_hash: str,
    role: str = "admin",
    is_active: bool = True,
    is_verified: bool = True,
    is_initial_admin: bool = False,
) -> dict[str, Any]:
    """Build a MongoDB document for the `admins` collection."""
    now = utc_now()
    doc: dict[str, Any] = {
        "full_name": " ".join(full_name.strip().split()),
        "email": email.lower().strip(),
        "password_hash": password_hash,
        "role": role,
        "is_active": is_active,
        "is_verified": is_verified,
        "created_at": now,
        "updated_at": now,
    }
    if is_initial_admin:
        # Enforced by a partial unique index to prevent concurrent initial-admin races.
        doc["singleton_key"] = INITIAL_ADMIN_SINGLETON_KEY
    return doc


def admin_otp_document(
    full_name: str,
    email: str,
    otp_hash: str,
    expires_at: datetime,
    resend_available_at: datetime,
    purpose: str = "admin_signup",
    request_count: int = 1,
    window_started_at: Optional[datetime] = None,
) -> dict[str, Any]:
    """Build a MongoDB document for the `admin_otps` collection."""
    now = utc_now()
    return {
        "full_name": " ".join(full_name.strip().split()),
        "email": email.lower().strip(),
        "otp_hash": otp_hash,
        "purpose": purpose,
        "attempts": 0,
        "is_verified": False,
        "is_used": False,
        "registration_token_hash": None,
        "verified_at": None,
        "used_at": None,
        "created_at": now,
        "updated_at": now,
        "expires_at": expires_at,
        "resend_available_at": resend_available_at,
        "request_count": request_count,
        "window_started_at": window_started_at or now,
    }


def serialize_admin(doc: dict[str, Any]) -> dict[str, Any]:
    """
    Serialize an admin MongoDB document for API responses.
    Never exposes `password_hash` or internal fields.
    """
    full_name = doc.get("full_name") or doc.get("name") or ""
    admin_id = str(doc["_id"])
    return {
        "id": admin_id,
        "_id": admin_id,
        "full_name": full_name,
        "name": full_name,
        "email": doc.get("email", ""),
        "role": doc.get("role", "admin"),
        "is_active": bool(doc.get("is_active", True)),
        "is_verified": bool(doc.get("is_verified", False)),
        "created_at": _to_iso(doc.get("created_at")),
        "updated_at": _to_iso(doc.get("updated_at")),
    }
