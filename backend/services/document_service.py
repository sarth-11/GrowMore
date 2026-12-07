"""
Centralized Startup & Campaign Document Management Service.

Stores file bytes securely under `uploads/company_docs/` with strict MIME /
magic-byte validation and metadata inside the `documents` collection.
Keeps investor/founder KYC uploads strictly isolated in `kyc_documents`.
"""

import uuid
from datetime import datetime, timezone
from pathlib import Path

from bson import ObjectId
from fastapi import HTTPException, UploadFile, status

from config.database import get_db
from models.document import (
    DOCUMENT_CATEGORIES,
    VISIBILITY_LEVELS,
    company_document_record,
    serialize_company_document,
)
from services.founder_service import get_startup_by_founder
from services.investor_service import get_investor_lookup_ids
from services.kyc_service import validate_file_signature
from utils.audit import log_admin_action

COMPANY_DOC_DIR = Path("uploads/company_docs")
MAX_COMPANY_DOC_SIZE = 10 * 1024 * 1024

ALLOWED_EXTENSIONS = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
}

QUALIFYING_INVESTOR_STATUSES = {
    "sent_to_merchant_banker",
    "payment_successful",
    "eligible_for_allocation",
    "approved",
    "validated",
    "recorded",
    "allocated",
}


def _id_variants(raw_id: object) -> list:
    s = str(raw_id or "")
    variants: list = [s]
    if ObjectId.is_valid(s):
        variants.append(ObjectId(s))
    return variants


async def _save_validated_upload(file: UploadFile) -> tuple[str, str, str, str, int]:
    original_filename = Path(file.filename or "document.pdf").name
    ext = Path(original_filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Only PDF, JPG, JPEG, and PNG files are accepted.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > MAX_COMPANY_DOC_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File size exceeds the 10 MB limit.",
        )
    if not validate_file_signature(ext, content):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content does not match its declared extension.",
        )

    COMPANY_DOC_DIR.mkdir(parents=True, exist_ok=True)
    storage_key = f"{uuid.uuid4().hex}_{original_filename}"
    target_path = COMPANY_DOC_DIR / storage_key
    target_path.write_bytes(content)

    return original_filename, storage_key, str(target_path), ALLOWED_EXTENSIONS[ext], len(content)


async def upload_founder_document(
    *,
    founder_user: dict,
    file: UploadFile,
    document_name: str,
    document_type: str,
    document_category: str,
    visibility: str = "Investor_Only",
) -> dict:
    if document_category == "KYC_DOCUMENTS":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="KYC documents must be submitted through the KYC onboarding flow.",
        )
    if document_category not in DOCUMENT_CATEGORIES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid document category. Must be one of {sorted(DOCUMENT_CATEGORIES)}",
        )
    if visibility not in VISIBILITY_LEVELS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid visibility level. Must be one of {sorted(VISIBILITY_LEVELS)}",
        )

    founder_id = str(founder_user["_id"])
    startup = await get_startup_by_founder(founder_id)
    if not startup:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No registered startup found for this founder account.",
        )

    db = get_db()
    startup_variants = _id_variants(startup["_id"])
    clean_type = (document_type or document_name).strip()

    # Prevent accidental duplicate uploads for the same active document type unless rejected
    existing = await db.documents.find_one(
        {
            "startup_id": {"$in": startup_variants},
            "document_category": document_category,
            "document_type": clean_type,
            "is_active_version": True,
        }
    )
    if existing and existing.get("verification_status") in ("pending", "verified"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An active document of this type is already pending or verified. Use replace instead.",
        )

    orig_name, storage_key, file_path, mime_type, file_size = await _save_validated_upload(file)

    doc = company_document_record(
        startup_id=startup["_id"],
        founder_id=founder_id,
        uploaded_by=founder_id,
        document_name=(document_name or orig_name).strip(),
        document_type=clean_type,
        document_category=document_category,
        file_path=file_path,
        storage_key=storage_key,
        mime_type=mime_type,
        file_size=file_size,
        visibility=visibility,
    )
    res = await db.documents.insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_company_document(
        doc,
        company_name=startup.get("brand_name") or startup.get("legal_name"),
        founder_name=founder_user.get("name"),
    )


async def replace_founder_document(
    *,
    document_id: str,
    founder_user: dict,
    file: UploadFile,
    document_name: str | None = None,
    visibility: str | None = None,
) -> dict:
    if not ObjectId.is_valid(str(document_id)):
        raise HTTPException(status_code=400, detail="Invalid document ID")

    db = get_db()
    existing = await db.documents.find_one({"_id": ObjectId(str(document_id))})
    if not existing:
        raise HTTPException(status_code=404, detail="Document not found")

    founder_id = str(founder_user["_id"])
    startup = await get_startup_by_founder(founder_id)
    if str(existing.get("founder_id")) != founder_id and (
        not startup or str(existing.get("startup_id")) != str(startup["_id"])
    ):
        raise HTTPException(status_code=403, detail="Not authorized to replace this document")

    if visibility and visibility not in VISIBILITY_LEVELS:
        raise HTTPException(status_code=400, detail="Invalid visibility setting")

    orig_name, storage_key, file_path, mime_type, file_size = await _save_validated_upload(file)
    now = datetime.now(timezone.utc)

    prior_snapshot = {
        "version": int(existing.get("version", 1) or 1),
        "document_name": existing.get("document_name"),
        "storage_key": existing.get("storage_key"),
        "file_path": existing.get("file_path"),
        "mime_type": existing.get("mime_type"),
        "file_size": existing.get("file_size"),
        "verification_status": existing.get("verification_status"),
        "rejection_reason": existing.get("rejection_reason"),
        "upload_date": existing.get("upload_date") or existing.get("created_at"),
        "verified_at": existing.get("verified_at"),
        "replaced_at": now,
    }
    history = list(existing.get("history") or [])
    history.append(prior_snapshot)

    next_version = int(existing.get("version", 1) or 1) + 1
    await db.documents.update_one(
        {"_id": existing["_id"]},
        {
            "$set": {
                "document_name": (document_name or orig_name).strip(),
                "file_path": file_path,
                "storage_key": storage_key,
                "mime_type": mime_type,
                "file_size": file_size,
                "upload_date": now,
                "verification_status": "pending",
                "visibility": visibility or existing.get("visibility", "Investor_Only"),
                "verified_by": None,
                "verified_at": None,
                "rejection_reason": None,
                "version": next_version,
                "history": history,
                "updated_at": now,
            }
        },
    )
    updated = await db.documents.find_one({"_id": existing["_id"]})
    return serialize_company_document(
        updated,
        company_name=startup.get("brand_name") if startup else None,
        founder_name=founder_user.get("name"),
    )


async def list_founder_documents(founder_user: dict) -> list[dict]:
    founder_id = str(founder_user["_id"])
    startup = await get_startup_by_founder(founder_id)
    if not startup:
        return []

    db = get_db()
    startup_variants = _id_variants(startup["_id"])
    founder_variants = _id_variants(founder_id)
    docs = (
        await db.documents.find(
            {
                "$or": [
                    {"startup_id": {"$in": startup_variants}},
                    {"founder_id": {"$in": founder_variants}},
                ]
            }
        )
        .sort("upload_date", -1)
        .to_list(length=200)
    )
    company_name = startup.get("brand_name") or startup.get("legal_name")
    return [
        serialize_company_document(
            d,
            company_name=company_name,
            founder_name=founder_user.get("name"),
        )
        for d in docs
    ]


async def list_admin_documents(
    *,
    startup_id: str | None = None,
    document_category: str | None = None,
    verification_status: str | None = None,
    search: str | None = None,
) -> list[dict]:
    db = get_db()
    query: dict = {}
    if startup_id:
        query["startup_id"] = {"$in": _id_variants(startup_id)}
    if document_category and document_category != "ALL":
        query["document_category"] = document_category
    if verification_status and verification_status != "ALL":
        query["verification_status"] = verification_status

    docs = await db.documents.find(query).sort("upload_date", -1).to_list(length=500)

    startups_map: dict[str, dict] = {}
    async for s in db.startups.find({}, {"brand_name": 1, "legal_name": 1, "founder_name": 1, "founder_user_id": 1}):
        startups_map[str(s["_id"])] = s

    users_map: dict[str, dict] = {}
    async for u in db.users.find({}, {"name": 1, "email": 1}):
        users_map[str(u["_id"])] = u

    results: list[dict] = []
    q = (search or "").strip().lower()
    for d in docs:
        st = startups_map.get(str(d.get("startup_id", "")), {})
        company_name = st.get("brand_name") or st.get("legal_name") or "Unknown Startup"
        u = users_map.get(str(d.get("founder_id", "")), {})
        founder_name = st.get("founder_name") or u.get("name") or u.get("email") or "Founder"

        if q:
            haystack = " ".join(
                [company_name, founder_name, d.get("document_name", ""), d.get("document_type", "")]
            ).lower()
            if q not in haystack:
                continue

        results.append(
            serialize_company_document(
                d,
                company_name=company_name,
                founder_name=founder_name,
            )
        )
    return results


async def review_admin_document(
    *,
    document_id: str,
    decision: str,
    admin_user: dict,
    reason: str | None = None,
    visibility: str | None = None,
) -> dict:
    if not ObjectId.is_valid(str(document_id)):
        raise HTTPException(status_code=400, detail="Invalid document ID")

    if decision not in ("verify", "reject", "request_resubmission"):
        raise HTTPException(status_code=400, detail="Invalid verification decision")
    if decision in ("reject", "request_resubmission") and (not reason or not reason.strip()):
        raise HTTPException(
            status_code=400,
            detail="A rejection/resubmission reason is required.",
        )

    db = get_db()
    doc = await db.documents.find_one({"_id": ObjectId(str(document_id))})
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    next_status = (
        "verified"
        if decision == "verify"
        else ("rejected" if decision == "reject" else "resubmission_required")
    )
    now = datetime.now(timezone.utc)
    update_fields: dict = {
        "verification_status": next_status,
        "verified_by": str(admin_user["_id"]),
        "verified_at": now,
        "rejection_reason": reason.strip() if reason else None,
        "updated_at": now,
    }
    if visibility and visibility in VISIBILITY_LEVELS:
        update_fields["visibility"] = visibility

    await db.documents.update_one({"_id": doc["_id"]}, {"$set": update_fields})

    await log_admin_action(
        admin_id=str(admin_user["_id"]),
        admin_email=admin_user.get("email", ""),
        action="REVIEW_COMPANY_DOCUMENT",
        target_type="document",
        target_id=str(doc["_id"]),
        details={
            "document_name": doc.get("document_name"),
            "startup_id": str(doc.get("startup_id")),
            "decision": next_status,
            "rejection_reason": reason.strip() if reason else None,
            "reviewed_at": now.isoformat(),
        },
    )

    updated = await db.documents.find_one({"_id": doc["_id"]})
    return serialize_company_document(updated)


async def _get_investor_qualified_startup_ids(investor_user_id: str) -> set[str]:
    """
    Resolve startup IDs where the authenticated investor holds a qualifying
    (successful / eligible / allocated) investment commitment.
    """
    db = get_db()
    lookup_ids = await get_investor_lookup_ids(investor_user_id)
    qualifying_campaign_ids: set[str] = set()
    qualifying_startup_ids: set[str] = set()

    for coll in (db.investment_commitments, db.commitments):
        async for doc in coll.find({"investor_id": {"$in": lookup_ids}}):
            norm = str(doc.get("status") or "").strip().lower()
            pay_norm = str(doc.get("payment_status") or "").strip().lower()
            if norm in QUALIFYING_INVESTOR_STATUSES or pay_norm in QUALIFYING_INVESTOR_STATUSES:
                if doc.get("startup_id"):
                    qualifying_startup_ids.add(str(doc["startup_id"]))
                if doc.get("campaign_id"):
                    qualifying_campaign_ids.add(str(doc["campaign_id"]))

    if qualifying_campaign_ids:
        camp_variants: list = []
        for cid in qualifying_campaign_ids:
            camp_variants.extend(_id_variants(cid))
        async for camp in db.campaigns.find(
            {"_id": {"$in": camp_variants}}, {"startup_id": 1}
        ):
            if camp.get("startup_id"):
                qualifying_startup_ids.add(str(camp["startup_id"]))

    return qualifying_startup_ids


async def list_investor_authorized_documents(
    *,
    investor_user: dict,
    startup_id: str | None = None,
) -> list[dict]:
    qualified_startups = await _get_investor_qualified_startup_ids(str(investor_user["_id"]))
    if not qualified_startups:
        return []

    if startup_id and startup_id not in qualified_startups:
        # Enforce backend authorization: investor cannot enumerate uninvested companies
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access documents for this startup.",
        )

    target_startup_ids = [startup_id] if startup_id else list(qualified_startups)
    startup_variants: list = []
    for sid in target_startup_ids:
        startup_variants.extend(_id_variants(sid))

    db = get_db()
    docs = (
        await db.documents.find(
            {
                "startup_id": {"$in": startup_variants},
                "verification_status": "verified",
                "visibility": {"$in": ["Public", "Investor_Only"]},
                "document_category": {"$in": list(DOCUMENT_CATEGORIES)},
            }
        )
        .sort("upload_date", -1)
        .to_list(length=300)
    )

    startups_map: dict[str, dict] = {}
    async for s in db.startups.find(
        {"_id": {"$in": startup_variants}}, {"brand_name": 1, "legal_name": 1}
    ):
        startups_map[str(s["_id"])] = s

    return [
        serialize_company_document(
            d,
            company_name=startups_map.get(str(d.get("startup_id")), {}).get("brand_name")
            or startups_map.get(str(d.get("startup_id")), {}).get("legal_name")
            or "Startup",
            include_history=False,
        )
        for d in docs
    ]


async def resolve_authorized_document_file(
    *,
    document_id: str,
    actor_role: str,
    actor_user: dict,
) -> tuple[Path, str, str]:
    if not ObjectId.is_valid(str(document_id)):
        raise HTTPException(status_code=400, detail="Invalid document ID")

    db = get_db()
    doc = await db.documents.find_one({"_id": ObjectId(str(document_id))})
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if doc.get("document_category") == "KYC_DOCUMENTS":
        raise HTTPException(status_code=403, detail="KYC documents are restricted.")

    actor_id = str(actor_user["_id"])
    doc_startup_id = str(doc.get("startup_id", ""))

    if actor_role == "admin":
        pass
    elif actor_role == "founder":
        founder_startup = await get_startup_by_founder(actor_id)
        if str(doc.get("founder_id")) != actor_id and (
            not founder_startup or str(founder_startup["_id"]) != doc_startup_id
        ):
            raise HTTPException(status_code=403, detail="Not authorized to access this document")
    elif actor_role == "investor":
        qualified = await _get_investor_qualified_startup_ids(actor_id)
        if doc_startup_id not in qualified:
            raise HTTPException(
                status_code=403,
                detail="Investment relationship required to access startup documents.",
            )
        if doc.get("verification_status") != "verified":
            raise HTTPException(
                status_code=403, detail="Document is not verified for investor viewing."
            )
        if doc.get("visibility") not in ("Public", "Investor_Only"):
            raise HTTPException(
                status_code=403, detail="Document visibility does not permit investor access."
            )
    else:
        raise HTTPException(status_code=403, detail="Forbidden")

    file_path = Path(doc.get("file_path", ""))
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Stored file not found on server")

    return (
        file_path,
        doc.get("mime_type", "application/octet-stream"),
        doc.get("document_name", file_path.name),
    )
