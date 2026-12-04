from datetime import datetime, timezone


def pending_registration_document(
    name: str,
    email: str,
    hashed_password: str,
    role: str,
    phone: str | None = None,
    extra_data: dict | None = None,
    registration_status: str = "pending",
) -> dict:
    now = datetime.now(timezone.utc)
    doc = {
        "name": name,
        "email": email.lower().strip(),
        "password_hash": hashed_password,
        "role": role,
        "phone": phone,
        "email_verified": False,
        "kyc_status": "pending",
        "document_ids": [],
        "aadhaar_document_id": None,
        "pan_document_id": None,
        "upload_token_hash": None,
        "upload_token_expires_at": None,
        "submitted_for_review_at": None,
        "reviewed_by": None,
        "reviewed_by_email": None,
        "reviewed_at": None,
        "rejection_reason": None,
        "registration_status": registration_status,
        "created_at": now,
        "updated_at": now,
        "expires_at": None,
    }
    if extra_data:
        doc.update(extra_data)
    return doc


def _iso_or_none(value) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value)


def serialize_pending_registration(doc: dict) -> dict:
    return {
        "_id": str(doc["_id"]),
        "name": doc.get("name", ""),
        "email": doc.get("email", ""),
        "role": doc.get("role", ""),
        "investor_type": doc.get("investor_type"),
        "phone": doc.get("phone"),
        "country": doc.get("country", "India"),
        "state": doc.get("state"),
        "city": doc.get("city"),
        "address": doc.get("address"),
        "company_name": doc.get("company_name"),
        "company_type": doc.get("company_type"),
        "designation": doc.get("designation"),
        "employee_id": doc.get("employee_id"),
        "email_verified": bool(doc.get("email_verified", False)),
        "kyc_status": doc.get("kyc_status", "pending"),
        "document_ids": [str(item) for item in doc.get("document_ids", [])],
        "aadhaar_document_id": (
            str(doc["aadhaar_document_id"]) if doc.get("aadhaar_document_id") else None
        ),
        "pan_document_id": (
            str(doc["pan_document_id"]) if doc.get("pan_document_id") else None
        ),
        "submitted_for_review_at": _iso_or_none(doc.get("submitted_for_review_at")),
        "reviewed_by": doc.get("reviewed_by"),
        "reviewed_by_email": doc.get("reviewed_by_email"),
        "reviewed_at": _iso_or_none(doc.get("reviewed_at")),
        "rejection_reason": doc.get("rejection_reason"),
        "registration_status": doc.get("registration_status", "pending"),
        "created_at": _iso_or_none(doc.get("created_at")) or "",
        "updated_at": _iso_or_none(doc.get("updated_at")) or "",
    }
