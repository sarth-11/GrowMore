import logging
from datetime import datetime, timezone
from typing import Any, Optional

from bson import ObjectId
from pymongo import ReturnDocument

from config.database import get_db

logger = logging.getLogger(__name__)

ADMINS_COLLECTION = "admins"
ADMIN_OTPS_COLLECTION = "admin_otps"


def normalize_email(email: str) -> str:
    return email.strip().lower()


async def ensure_admin_indexes() -> None:
    """Create required indexes for `admins` and `admin_otps` collections."""
    db = get_db()
    await db[ADMINS_COLLECTION].create_index([("email", 1)], unique=True)
    await db[ADMINS_COLLECTION].create_index(
        [("singleton_key", 1)],
        unique=True,
        partialFilterExpression={"singleton_key": {"$exists": True}},
    )
    await db[ADMIN_OTPS_COLLECTION].create_index([("email", 1)], unique=True)
    await db[ADMIN_OTPS_COLLECTION].create_index([("expires_at", 1)], expireAfterSeconds=0)


async def count_admins() -> int:
    """
    Count completed, valid administrator accounts in the `admins` collection.
    Incomplete/invalid records and `admin_otps` pending OTPs are excluded.
    """
    diagnostics = await inspect_admins_collection()
    return diagnostics["completed_valid"]


async def count_pending_otps() -> int:
    """Count pending OTP records in the `admin_otps` collection."""
    db = get_db()
    return await db[ADMIN_OTPS_COLLECTION].count_documents({"is_used": False})


async def inspect_admins_collection() -> dict[str, Any]:
    """
    Safely inspect `admins` collection records for diagnostics without exposing
    passwords, hashes, or secrets, and distinguish completed accounts from
    incomplete/invalid/placeholder documents without deleting any record.
    """
    db = get_db()
    total = 0
    completed_valid = 0
    active_count = 0
    inactive_count = 0
    verified_count = 0
    unverified_count = 0
    invalid_records: list[dict[str, Any]] = []

    cursor = db[ADMINS_COLLECTION].find(
        {},
        {
            "_id": 1,
            "email": 1,
            "role": 1,
            "is_active": 1,
            "is_verified": 1,
            "password_hash": 1,
            "full_name": 1,
            "name": 1,
            "created_at": 1,
        },
    )
    async for doc in cursor:
        total += 1
        if doc.get("is_active", True):
            active_count += 1
        else:
            inactive_count += 1
        if doc.get("is_verified", False):
            verified_count += 1
        else:
            unverified_count += 1

        issues: list[str] = []
        email = str(doc.get("email") or "").strip().lower()
        if not email or "@" not in email:
            issues.append("missing_or_invalid_email")
        if doc.get("role") != "admin":
            issues.append("unexpected_role")
        if not bool(doc.get("is_verified", False)):
            issues.append("unverified_account")
        pw_hash = doc.get("password_hash")
        if (
            not isinstance(pw_hash, str)
            or not pw_hash.startswith(("$2a$", "$2b$", "$2y$"))
            or len(pw_hash) != 60
        ):
            issues.append("invalid_bcrypt_password_hash")
        display_name = str(doc.get("full_name") or doc.get("name") or "").strip()
        if len(display_name) < 2:
            issues.append("missing_name")
        if not isinstance(doc.get("created_at"), datetime):
            issues.append("non_datetime_created_at")

        if issues:
            invalid_records.append({"id": str(doc["_id"]), "issues": issues})
            logger.warning(
                "Incomplete or invalid document in %s.%s (_id=%s): issues=%s. Not counted as completed admin and not auto-deleted.",
                db.name,
                ADMINS_COLLECTION,
                str(doc["_id"]),
                ",".join(issues),
            )
        else:
            completed_valid += 1

    pending_otps = await count_pending_otps()
    logger.info(
        "Admin collection diagnostics: database=%s collection=%s total=%d completed_valid=%d active=%d inactive=%d verified=%d unverified=%d invalid=%d pending_otps=%d",
        db.name,
        ADMINS_COLLECTION,
        total,
        completed_valid,
        active_count,
        inactive_count,
        verified_count,
        unverified_count,
        len(invalid_records),
        pending_otps,
    )
    return {
        "database": db.name,
        "collection": ADMINS_COLLECTION,
        "total": total,
        "completed_valid": completed_valid,
        "active": active_count,
        "inactive": inactive_count,
        "verified": verified_count,
        "unverified": unverified_count,
        "invalid_records": invalid_records,
        "pending_otps": pending_otps,
    }


async def find_admin_by_email(email: str) -> Optional[dict[str, Any]]:
    db = get_db()
    return await db[ADMINS_COLLECTION].find_one({"email": normalize_email(email)})


async def find_admin_by_id(admin_id: str) -> Optional[dict[str, Any]]:
    if not ObjectId.is_valid(admin_id):
        return None
    db = get_db()
    return await db[ADMINS_COLLECTION].find_one({"_id": ObjectId(admin_id)})


async def email_exists(email: str) -> bool:
    """Check whether an administrator with this normalized email already exists in `admins`."""
    db = get_db()
    existing = await db[ADMINS_COLLECTION].find_one(
        {"email": normalize_email(email)},
        {"_id": 1},
    )
    return existing is not None


async def create_admin(admin_data: dict[str, Any]) -> dict[str, Any]:
    db = get_db()
    result = await db[ADMINS_COLLECTION].insert_one(admin_data)
    created = dict(admin_data)
    created["_id"] = result.inserted_id
    return created


async def update_admin(admin_id: str, update_fields: dict[str, Any]) -> Optional[dict[str, Any]]:
    if not ObjectId.is_valid(admin_id):
        return None
    db = get_db()
    fields = dict(update_fields)
    fields.setdefault("updated_at", datetime.now(timezone.utc))
    return await db[ADMINS_COLLECTION].find_one_and_update(
        {"_id": ObjectId(admin_id)},
        {"$set": fields},
        return_document=ReturnDocument.AFTER,
    )


async def create_otp_record(email: str, otp_data: dict[str, Any]) -> dict[str, Any]:
    """Insert or replace the active OTP record for `email`, invalidating any prior OTP."""
    db = get_db()
    normalized = normalize_email(email)
    return await db[ADMIN_OTPS_COLLECTION].find_one_and_update(
        {"email": normalized},
        {"$set": otp_data},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )


async def find_active_otp_record(email: str, purpose: str = "admin_signup") -> Optional[dict[str, Any]]:
    db = get_db()
    return await db[ADMIN_OTPS_COLLECTION].find_one(
        {
            "email": normalize_email(email),
            "purpose": purpose,
            "is_used": False,
        }
    )


async def increment_otp_attempts(otp_id: ObjectId) -> Optional[dict[str, Any]]:
    db = get_db()
    return await db[ADMIN_OTPS_COLLECTION].find_one_and_update(
        {"_id": otp_id},
        {
            "$inc": {"attempts": 1},
            "$set": {"updated_at": datetime.now(timezone.utc)},
        },
        return_document=ReturnDocument.AFTER,
    )


async def mark_otp_record_verified(
    otp_id: ObjectId,
    registration_token_hash: str,
    completion_expires_at: datetime,
) -> Optional[dict[str, Any]]:
    db = get_db()
    now = datetime.now(timezone.utc)
    return await db[ADMIN_OTPS_COLLECTION].find_one_and_update(
        {"_id": otp_id, "is_used": False},
        {
            "$set": {
                "is_verified": True,
                "verified_at": now,
                "registration_token_hash": registration_token_hash,
                "expires_at": completion_expires_at,
                "updated_at": now,
            }
        },
        return_document=ReturnDocument.AFTER,
    )


async def consume_verified_otp_record(
    email: str,
    registration_token_hash: str,
    now: datetime,
    purpose: str = "admin_signup",
) -> Optional[dict[str, Any]]:
    """
    Atomically claim a verified, unexpired, single-use OTP record for registration completion.
    """
    db = get_db()
    return await db[ADMIN_OTPS_COLLECTION].find_one_and_update(
        {
            "email": normalize_email(email),
            "purpose": purpose,
            "is_verified": True,
            "is_used": False,
            "registration_token_hash": registration_token_hash,
            "expires_at": {"$gt": now},
        },
        {
            "$set": {
                "is_used": True,
                "used_at": now,
                "updated_at": now,
            }
        },
        return_document=ReturnDocument.AFTER,
    )


async def release_otp_consumption(otp_id: ObjectId) -> None:
    """Revert `is_used` if account creation fails due to a transient error."""
    db = get_db()
    await db[ADMIN_OTPS_COLLECTION].update_one(
        {"_id": otp_id},
        {"$set": {"is_used": False, "used_at": None, "updated_at": datetime.now(timezone.utc)}},
    )


async def invalidate_otp_record(otp_id: ObjectId) -> None:
    db = get_db()
    await db[ADMIN_OTPS_COLLECTION].delete_one({"_id": otp_id})
