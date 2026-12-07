from datetime import datetime, timezone
from bson import ObjectId

DOCUMENT_CATEGORIES = {
    "COMPANY_REGISTRATION",
    "BUSINESS_DOCUMENTS",
    "FINANCIAL_DOCUMENTS",
    "LEGAL_DOCUMENTS",
}

VISIBILITY_LEVELS = {
    "Public",
    "Investor_Only",
    "Admin_Only",
    "Founder_Only",
    "Restricted",
}

VERIFICATION_STATUSES = {
    "pending",
    "verified",
    "rejected",
    "resubmission_required",
}


def _to_iso(value: object) -> str:
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value) if value else ""


def company_document_record(
    *,
    startup_id: str,
    founder_id: str,
    uploaded_by: str,
    document_name: str,
    document_type: str,
    document_category: str,
    file_path: str,
    storage_key: str,
    mime_type: str,
    file_size: int,
    visibility: str = "Investor_Only",
    version: int = 1,
    history: list[dict] | None = None,
) -> dict:
    now = datetime.now(timezone.utc)
    return {
        "startup_id": ObjectId(startup_id) if ObjectId.is_valid(str(startup_id)) else str(startup_id),
        "founder_id": ObjectId(founder_id) if ObjectId.is_valid(str(founder_id)) else str(founder_id),
        "uploaded_by": str(uploaded_by),
        "document_name": document_name,
        "document_type": document_type,
        "document_category": document_category,
        "file_path": file_path,
        "storage_key": storage_key,
        "mime_type": mime_type,
        "file_size": int(file_size),
        "upload_date": now,
        "verification_status": "pending",
        "visibility": visibility,
        "verified_by": None,
        "verified_at": None,
        "rejection_reason": None,
        "version": version,
        "is_active_version": True,
        "history": history or [],
        "created_at": now,
        "updated_at": now,
    }


def serialize_company_document(
    doc: dict,
    *,
    company_name: str | None = None,
    founder_name: str | None = None,
    include_history: bool = True,
) -> dict:
    doc_id = str(doc["_id"])
    payload = {
        "_id": doc_id,
        "document_id": doc_id,
        "startup_id": str(doc.get("startup_id", "")),
        "founder_id": str(doc.get("founder_id", "")),
        "uploaded_by": str(doc.get("uploaded_by", "")),
        "document_name": doc.get("document_name", ""),
        "document_type": doc.get("document_type", ""),
        "document_category": doc.get("document_category", "BUSINESS_DOCUMENTS"),
        "mime_type": doc.get("mime_type", "application/octet-stream"),
        "file_size": int(doc.get("file_size", 0) or 0),
        "upload_date": _to_iso(doc.get("upload_date") or doc.get("created_at")),
        "verification_status": doc.get("verification_status", "pending"),
        "visibility": doc.get("visibility", "Investor_Only"),
        "verified_by": str(doc["verified_by"]) if doc.get("verified_by") else None,
        "verified_at": _to_iso(doc.get("verified_at")) if doc.get("verified_at") else None,
        "rejection_reason": doc.get("rejection_reason"),
        "version": int(doc.get("version", 1) or 1),
        "is_active_version": bool(doc.get("is_active_version", True)),
        "created_at": _to_iso(doc.get("created_at")),
        "updated_at": _to_iso(doc.get("updated_at")),
    }
    if company_name is not None:
        payload["company_name"] = company_name
    if founder_name is not None:
        payload["founder_name"] = founder_name
    if include_history:
        payload["history"] = [
            {
                **item,
                "upload_date": _to_iso(item.get("upload_date")),
                "verified_at": _to_iso(item.get("verified_at")) if item.get("verified_at") else None,
                "replaced_at": _to_iso(item.get("replaced_at")),
            }
            for item in (doc.get("history") or [])
        ]
    return payload
