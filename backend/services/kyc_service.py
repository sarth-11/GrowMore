import hashlib
import hmac
import uuid
from datetime import datetime, timezone
from pathlib import Path

from bson import ObjectId
from fastapi import HTTPException, UploadFile, status

from config.database import get_db
from models.kyc_document import (
    kyc_document_metadata,
    serialize_kyc_document,
)

UPLOAD_DIR = Path("uploads/kyc")
MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_DOCUMENTS = 5
ALLOWED_DOCUMENT_TYPES = {"general", "aadhaar", "pan"}

ALLOWED_FILES = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}


def validate_file_signature(
    file_extension: str,
    content: bytes,
) -> bool:
    if file_extension == ".pdf":
        return content.startswith(b"%PDF-")
    if file_extension in [".jpg", ".jpeg"]:
        return content.startswith(b"\xff\xd8\xff")
    if file_extension == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    return False


async def upload_kyc_document(
    registration_id: str,
    upload_token: str,
    file: UploadFile,
    document_type: str = "general",
) -> dict:
    clean_doc_type = (document_type or "general").strip().lower()
    if clean_doc_type not in ALLOWED_DOCUMENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid document type. Must be aadhaar or pan.",
        )

    if not ObjectId.is_valid(registration_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid registration ID",
        )

    db = get_db()
    registration = await db.pending_registrations.find_one({
        "_id": ObjectId(registration_id)
    })

    if registration is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registration not found",
        )

    stored_token_hash = registration.get("upload_token_hash")
    if not stored_token_hash or not upload_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired upload token",
        )

    submitted_token_hash = hashlib.sha256(upload_token.encode()).hexdigest()
    if not hmac.compare_digest(submitted_token_hash, stored_token_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired upload token",
        )

    token_expiry = registration.get("upload_token_expires_at")
    if not token_expiry:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Upload token expiry not found",
        )
    if token_expiry.tzinfo is None:
        token_expiry = token_expiry.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) >= token_expiry:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Upload token has expired. Request a new verification session.",
        )

    reg_status = registration.get("registration_status")
    if reg_status not in ("pending", "pending_document_upload"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Documents cannot be uploaded in the current registration state.",
        )

    if reg_status == "pending_document_upload" and not registration.get("email_verified", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email OTP verification must be completed before uploading documents.",
        )

    if registration.get("kyc_status") == "approved":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="KYC is already approved",
        )

    existing_documents = list(registration.get("document_ids", []))
    replacing_existing_typed_doc = clean_doc_type in ("aadhaar", "pan") and bool(
        registration.get(f"{clean_doc_type}_document_id")
    )
    if len(existing_documents) >= MAX_DOCUMENTS and not replacing_existing_typed_doc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Maximum {MAX_DOCUMENTS} documents are allowed",
        )

    original_filename = file.filename or "document"
    file_extension = Path(original_filename).suffix.lower()

    if file_extension not in ALLOWED_FILES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF, JPG, JPEG and PNG files are allowed",
        )

    expected_content_type = ALLOWED_FILES[file_extension]
    if file.content_type not in (expected_content_type, "application/octet-stream"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content type does not match its extension",
        )

    content = await file.read(MAX_FILE_SIZE + 1)
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty",
        )
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File size must not exceed 5 MB",
        )
    if not validate_file_signature(file_extension, content):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted file content",
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid.uuid4().hex}{file_extension}"
    file_path = UPLOAD_DIR / stored_filename

    try:
        file_path.write_bytes(content)

        metadata = kyc_document_metadata(
            registration_id=registration_id,
            original_filename=Path(original_filename).name,
            stored_filename=stored_filename,
            file_path=str(file_path),
            content_type=expected_content_type,
            file_size=len(content),
            document_type=clean_doc_type,
        )

        result = await db.kyc_documents.insert_one(metadata)
        new_doc_id = str(result.inserted_id)

        update_ops: dict = {
            "$set": {"updated_at": datetime.now(timezone.utc)},
        }

        if clean_doc_type in ("aadhaar", "pan"):
            field_name = f"{clean_doc_type}_document_id"
            previous_doc_id = registration.get(field_name)
            updated_doc_ids = [
                str(doc_id)
                for doc_id in existing_documents
                if str(doc_id) != str(previous_doc_id)
            ]
            updated_doc_ids.append(new_doc_id)
            update_ops["$set"][field_name] = new_doc_id
            update_ops["$set"]["document_ids"] = updated_doc_ids

            if previous_doc_id and ObjectId.is_valid(str(previous_doc_id)):
                old_doc = await db.kyc_documents.find_one({"_id": ObjectId(str(previous_doc_id))})
                if old_doc:
                    old_path = Path(old_doc.get("file_path", ""))
                    if old_path.is_file():
                        old_path.unlink(missing_ok=True)
                    await db.kyc_documents.delete_one({"_id": ObjectId(str(previous_doc_id))})
        else:
            update_ops["$push"] = {"document_ids": new_doc_id}

        await db.pending_registrations.update_one(
            {
                "_id": ObjectId(registration_id),
                "upload_token_hash": stored_token_hash,
            },
            update_ops,
        )

        saved_document = await db.kyc_documents.find_one({"_id": result.inserted_id})
        return serialize_kyc_document(saved_document)

    except Exception:
        if file_path.exists():
            file_path.unlink(missing_ok=True)
        raise
    finally:
        await file.close()


async def get_registration_documents(registration_id: str) -> list:
    if not ObjectId.is_valid(registration_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid registration ID",
        )

    db = get_db()
    registration = await db.pending_registrations.find_one({
        "_id": ObjectId(registration_id)
    })

    if registration is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registration not found",
        )

    documents = await db.kyc_documents.find({
        "registration_id": ObjectId(registration_id)
    }).to_list(length=MAX_DOCUMENTS)

    return [serialize_kyc_document(document) for document in documents]


async def get_kyc_document_file(document_id: str) -> tuple[Path, str, str]:
    """
    Securely locate a KYC document on disk for administrator inspection only.
    Never exposes file system paths in public URLs.
    """
    if not ObjectId.is_valid(document_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid document ID",
        )

    db = get_db()
    doc = await db.kyc_documents.find_one({"_id": ObjectId(document_id)})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    resolved_root = UPLOAD_DIR.resolve()
    candidate_path = Path(doc.get("file_path", "")).resolve()
    if resolved_root not in candidate_path.parents or not candidate_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document file unavailable",
        )

    return (
        candidate_path,
        doc.get("original_filename", "kyc-document"),
        doc.get("content_type", "application/octet-stream"),
    )
