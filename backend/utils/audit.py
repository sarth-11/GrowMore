from datetime import datetime, timezone
from typing import Any, Optional
from config.database import get_db


async def log_admin_action(
    admin_id: str,
    admin_email: str,
    action: str,
    target_type: str,
    target_id: str,
    details: Optional[dict[str, Any] | str] = None,
) -> dict:
    """
    Write a timestamped audit record to the `admin_audit_logs` MongoDB collection.
    """
    db = get_db()
    now = datetime.now(timezone.utc)

    doc = {
        "admin_id": str(admin_id),
        "admin_email": admin_email,
        "action": action,
        "target_type": target_type,
        "target_id": str(target_id),
        "details": details if details is not None else {},
        "created_at": now,
    }
    res = await db.admin_audit_logs.insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_audit_log(doc)


def serialize_audit_log(doc: dict) -> dict:
    created_at = doc.get("created_at")
    return {
        "_id": str(doc["_id"]),
        "admin_id": str(doc.get("admin_id", "")),
        "admin_email": doc.get("admin_email", ""),
        "action": doc.get("action", ""),
        "target_type": doc.get("target_type", ""),
        "target_id": str(doc.get("target_id", "")),
        "details": doc.get("details", {}),
        "created_at": created_at.isoformat() if isinstance(created_at, datetime) else str(created_at or ""),
    }
