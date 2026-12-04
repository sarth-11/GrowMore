from datetime import datetime, timezone
from bson import ObjectId


def kyc_document_metadata(
    registration_id: str,
    original_filename: str,
    stored_filename: str,
    file_path: str,
    content_type: str,
    file_size: int,
    document_type: str = "general",
) -> dict:
    now = datetime.now(timezone.utc)

    return {
        "registration_id": ObjectId(registration_id),
        "document_type": document_type,
        "original_filename": original_filename,
        "stored_filename": stored_filename,
        "file_path": file_path,
        "content_type": content_type,
        "file_size": file_size,
        "verification_status": "pending",
        "reviewed_by": None,
        "reviewed_at": None,
        "rejection_reason": None,
        "created_at": now,
        "updated_at": now,
    }


def serialize_kyc_document(doc: dict) -> dict:
    return {
        "_id": str(doc["_id"]),
        "registration_id": str(doc["registration_id"]),
        "document_type": doc.get("document_type", "general"),
        "original_filename": doc["original_filename"],
        "content_type": doc["content_type"],
        "file_size": doc["file_size"],
        "verification_status": doc["verification_status"],
        "rejection_reason": doc.get("rejection_reason"),
        "created_at": doc["created_at"].isoformat(),
        "updated_at": doc["updated_at"].isoformat(),
    }
