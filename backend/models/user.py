from datetime import datetime, timezone
from typing import Literal

ROLES = Literal["founder", "investor", "admin"]


def user_document(
    name: str,
    email: str,
    hashed_password: str,
    role: str,
    is_active: bool = True,
    kyc_status: str = "approved",
    investor_type: str | None = None,
    phone: str | None = None,
) -> dict:
    now = datetime.now(timezone.utc)

    doc = {
        "name": name,
        "email": email.lower().strip(),
        "password_hash": hashed_password,
        "role": role,
        "email_verified": True,
        "is_verified": True,
        "kyc_status": kyc_status,
        "is_active": is_active,
        "created_at": now,
        "updated_at": now,
    }
    if investor_type:
        doc["investor_type"] = investor_type
    if phone:
        doc["phone"] = phone
    return doc


def _to_iso(val) -> str:
    if isinstance(val, datetime):
        return val.isoformat()
    if val is None:
        return ""
    return str(val)


def serialize_user(doc: dict) -> dict:
    verified = bool(doc.get("email_verified", doc.get("is_verified", False)))
    return {
        "_id": str(doc["_id"]),
        "name": doc.get("name", ""),
        "email": doc.get("email", ""),
        "role": doc.get("role", "investor"),
        "email_verified": verified,
        "is_verified": verified,
        "kyc_status": doc.get("kyc_status", "pending"),
        "is_active": bool(doc.get("is_active", True)),
        "phone": doc.get("phone"),
        "investor_type": doc.get("investor_type"),
        "created_at": _to_iso(doc.get("created_at")),
        "updated_at": _to_iso(doc.get("updated_at")),
    }
