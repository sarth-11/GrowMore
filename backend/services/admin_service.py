import hashlib
import hmac
import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from bson import ObjectId
from pymongo.errors import DuplicateKeyError, PyMongoError

from config.database import get_db
from config.settings import settings
from models.admin_model import admin_document, admin_otp_document, serialize_admin, utc_now
from models.investor_profile import investor_profile_document
from models.kyc_document import serialize_kyc_document
from models.pending_registration import serialize_pending_registration
from models.user import serialize_user, user_document
from repositories.admin_dashboard_repository import (
    aggregate_campaigns_summary,
    aggregate_investments_summary,
    aggregate_mock_aif_summary,
    aggregate_users_summary,
    count_startups,
    fetch_recent_audit_logs,
)
from schemas.admin_dashboard_schema import (
    DashboardSummaryResponse,
    RecentActivitiesResponse,
)
from repositories.admin_repository import (
    consume_verified_otp_record,
    create_admin,
    create_otp_record,
    email_exists,
    find_active_otp_record,
    find_admin_by_email,
    find_admin_by_id,
    increment_otp_attempts,
    inspect_admins_collection,
    invalidate_otp_record,
    mark_otp_record_verified,
    normalize_email,
    release_otp_consumption,
    update_admin,
)
from utils.audit import log_admin_action, serialize_audit_log
from utils.email import send_admin_otp_email
from utils.jwt import create_access_token
from utils.otp import generate_otp
from utils.password import hash_password, verify_password

logger = logging.getLogger(__name__)

OTP_EXPIRATION_SECONDS = settings.OTP_EXPIRATION_SECONDS
OTP_MAX_ATTEMPTS = settings.OTP_MAX_ATTEMPTS
OTP_RESEND_COOLDOWN_SECONDS = settings.OTP_RESEND_COOLDOWN_SECONDS
ADMIN_REGISTRATION_COMPLETION_SECONDS = settings.ADMIN_REGISTRATION_COMPLETION_SECONDS
OTP_MAX_REQUESTS_PER_WINDOW = 5
OTP_REQUEST_WINDOW_SECONDS = 900


class AdminAuthError(Exception):
    """Base domain exception for admin authentication flows."""


class RegistrationClosedError(AdminAuthError):
    pass


class TooManyAttemptsError(AdminAuthError):
    pass


class RateLimitError(AdminAuthError):
    def __init__(self, message: str, retry_after: int = OTP_RESEND_COOLDOWN_SECONDS):
        super().__init__(message)
        self.retry_after = retry_after


class ConflictError(AdminAuthError):
    pass


class InvalidCredentialsError(AdminAuthError):
    pass


class AdminForbiddenError(AdminAuthError):
    pass


class InvalidOTPError(AdminAuthError):
    pass


class OTPExpiredError(AdminAuthError):
    pass


class OTPNotFoundError(AdminAuthError):
    pass


class InvalidRegistrationSessionError(AdminAuthError):
    pass


class EmailDeliveryError(AdminAuthError):
    pass


class DatabaseOperationError(AdminAuthError):
    pass


def _hash_scoped_secret(value: str, context: str) -> str:
    """Compute an HMAC-SHA256 digest bound to a context string."""
    key = settings.JWT_SECRET.encode("utf-8")
    msg = f"{context}:{value}".encode("utf-8")
    return hmac.new(key, msg, hashlib.sha256).hexdigest()


def _ensure_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if not isinstance(dt, datetime):
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _to_iso(val) -> str:
    if isinstance(val, datetime):
        return val.isoformat()
    if val is None:
        return ""
    return str(val)


def _normalize_campaign_status(raw: Optional[str]) -> str:
    s = (raw or "Draft").strip().lower()
    if s in ("active", "live"):
        return "Active"
    if s in ("closed", "funded", "completed"):
        return "Closed"
    return "Draft"


def validate_registration_id(registration_id: str):
    if not ObjectId.is_valid(registration_id):
        raise ValueError("Invalid registration ID")
    return ObjectId(registration_id)


# ---------------------------------------------------------------------------
# Admin Registration (Initial Bootstrap via 120s Email OTP) & Authentication
# ---------------------------------------------------------------------------
async def is_initial_admin_registration_allowed() -> bool:
    """
    Allow public admin signup only when the `admins` collection contains zero
    completed, valid administrator accounts. Incomplete/placeholder records and
    pending OTP records in `admin_otps` are never counted as completed admins.
    """
    try:
        diagnostics = await inspect_admins_collection()
        return diagnostics["completed_valid"] == 0
    except PyMongoError as exc:
        logger.exception("Database error while checking initial admin registration eligibility")
        raise DatabaseOperationError(
            "Unable to verify administrator registration status due to a database error."
        ) from exc


async def request_admin_signup_otp(full_name: str, email: str) -> dict:
    """
    Validate initial-admin eligibility, enforce resend limits, store a hashed
    120-second OTP, and send the verification email.
    """
    normalized_email = normalize_email(email)
    clean_name = " ".join(full_name.strip().split())

    try:
        if not await is_initial_admin_registration_allowed():
            raise RegistrationClosedError("Administrator registration is currently closed.")

        if await email_exists(normalized_email):
            raise ConflictError("An administrator account with this email already exists.")

        now = utc_now()
        existing_record = await find_active_otp_record(normalized_email, purpose="admin_signup")
        request_count = 1
        window_started_at = now

        if existing_record:
            resend_available_at = _ensure_utc(existing_record.get("resend_available_at"))
            if resend_available_at and now < resend_available_at:
                wait_seconds = max(1, int((resend_available_at - now).total_seconds()))
                raise RateLimitError(
                    f"Please wait {wait_seconds} seconds before requesting another OTP.",
                    retry_after=wait_seconds,
                )

            prev_window_start = _ensure_utc(existing_record.get("window_started_at"))
            if (
                prev_window_start
                and (now - prev_window_start).total_seconds() < OTP_REQUEST_WINDOW_SECONDS
            ):
                prev_count = int(existing_record.get("request_count", 0))
                if prev_count >= OTP_MAX_REQUESTS_PER_WINDOW:
                    raise RateLimitError(
                        "Too many OTP requests for this email. Please try again later.",
                        retry_after=OTP_REQUEST_WINDOW_SECONDS,
                    )
                request_count = prev_count + 1
                window_started_at = prev_window_start

        otp = generate_otp(6)
        otp_hash = _hash_scoped_secret(otp, f"otp:{normalized_email}")
        expires_at = now + timedelta(seconds=OTP_EXPIRATION_SECONDS)
        resend_available_at = now + timedelta(seconds=OTP_RESEND_COOLDOWN_SECONDS)

        otp_doc = admin_otp_document(
            full_name=clean_name,
            email=normalized_email,
            otp_hash=otp_hash,
            expires_at=expires_at,
            resend_available_at=resend_available_at,
            purpose="admin_signup",
            request_count=request_count,
            window_started_at=window_started_at,
        )
        stored_otp_doc = await create_otp_record(normalized_email, otp_doc)
    except PyMongoError as exc:
        logger.exception("Database error while storing admin OTP record")
        raise DatabaseOperationError("Unable to process OTP request due to a database error.") from exc

    try:
        await send_admin_otp_email(normalized_email, clean_name, otp)
    except Exception as exc:
        logger.exception("Failed to send admin OTP email to %s", normalized_email)
        if stored_otp_doc and stored_otp_doc.get("_id"):
            try:
                await invalidate_otp_record(stored_otp_doc["_id"])
            except PyMongoError:
                logger.warning("Failed to clean up undelivered admin OTP record for %s", normalized_email)
        raise EmailDeliveryError("Unable to send verification OTP email. Please try again later.") from exc

    return {
        "email": normalized_email,
        "expires_in": OTP_EXPIRATION_SECONDS,
        "expires_in_seconds": OTP_EXPIRATION_SECONDS,
        "resend_cooldown_seconds": OTP_RESEND_COOLDOWN_SECONDS,
        "expires_at": expires_at.isoformat(),
    }


async def verify_admin_signup_otp(email: str, otp: str) -> dict:
    """
    Verify the 6-digit OTP against the hashed record, strictly enforcing
    current_time < expires_at and maximum attempt limits without creating the admin yet.
    """
    normalized_email = normalize_email(email)
    clean_otp = otp.strip()

    try:
        if not await is_initial_admin_registration_allowed():
            raise RegistrationClosedError("Administrator registration is currently closed.")

        record = await find_active_otp_record(normalized_email, purpose="admin_signup")
        if not record:
            raise OTPNotFoundError(
                "No pending OTP verification found for this email. Please request a new OTP."
            )

        now = utc_now()
        expires_at = _ensure_utc(record.get("expires_at"))
        if not expires_at or now >= expires_at:
            await invalidate_otp_record(record["_id"])
            raise OTPExpiredError("OTP has expired. Please request a new one.")

        attempts = int(record.get("attempts", 0))
        if attempts >= OTP_MAX_ATTEMPTS:
            await invalidate_otp_record(record["_id"])
            raise TooManyAttemptsError(
                "Maximum OTP verification attempts exceeded. Please request a new OTP."
            )

        submitted_hash = _hash_scoped_secret(clean_otp, f"otp:{normalized_email}")
        if not hmac.compare_digest(submitted_hash, record["otp_hash"]):
            updated = await increment_otp_attempts(record["_id"])
            new_attempts = int((updated or {}).get("attempts", attempts + 1))
            if new_attempts >= OTP_MAX_ATTEMPTS:
                await invalidate_otp_record(record["_id"])
                raise TooManyAttemptsError(
                    "Too many failed OTP attempts. Please request a new OTP."
                )
            remaining = OTP_MAX_ATTEMPTS - new_attempts
            raise InvalidOTPError(f"Invalid OTP code. {remaining} attempt(s) remaining.")

        registration_token = secrets.token_urlsafe(32)
        registration_token_hash = _hash_scoped_secret(
            registration_token, f"reg:{normalized_email}"
        )
        completion_expires_at = now + timedelta(seconds=ADMIN_REGISTRATION_COMPLETION_SECONDS)

        verified_record = await mark_otp_record_verified(
            otp_id=record["_id"],
            registration_token_hash=registration_token_hash,
            completion_expires_at=completion_expires_at,
        )
        if not verified_record:
            raise InvalidRegistrationSessionError(
                "Unable to verify OTP session. Please request a new OTP."
            )
    except PyMongoError as exc:
        logger.exception("Database error while verifying admin OTP")
        raise DatabaseOperationError("Unable to verify OTP due to a database error.") from exc

    return {
        "email": normalized_email,
        "verified": True,
        "registration_token": registration_token,
        "expires_in_seconds": ADMIN_REGISTRATION_COMPLETION_SECONDS,
    }


async def complete_admin_registration(
    email: str,
    registration_token: str,
    password: str,
    full_name: Optional[str] = None,
) -> dict:
    """
    Create the initial administrator account after OTP verification.
    Uses atomic OTP consumption plus MongoDB unique indexes to prevent duplicate
    or concurrent multi-admin creation.
    """
    normalized_email = normalize_email(email)
    token_hash = _hash_scoped_secret(registration_token.strip(), f"reg:{normalized_email}")
    now = utc_now()

    try:
        if not await is_initial_admin_registration_allowed():
            raise RegistrationClosedError("Administrator registration is currently closed.")

        if await email_exists(normalized_email):
            raise ConflictError("An administrator account with this email already exists.")

        consumed_record = await consume_verified_otp_record(
            email=normalized_email,
            registration_token_hash=token_hash,
            now=now,
            purpose="admin_signup",
        )
        if not consumed_record:
            existing = await find_active_otp_record(normalized_email, purpose="admin_signup")
            if not existing:
                raise InvalidRegistrationSessionError(
                    "No verified registration session found. Please request and verify an OTP first."
                )
            if not existing.get("is_verified", False):
                raise InvalidRegistrationSessionError(
                    "OTP verification has not been completed for this email."
                )
            expires_at = _ensure_utc(existing.get("expires_at"))
            if not expires_at or now >= expires_at:
                await invalidate_otp_record(existing["_id"])
                raise OTPExpiredError(
                    "Verified registration session has expired. Please request a new OTP."
                )
            raise InvalidRegistrationSessionError("Invalid registration token.")

        final_name = (full_name or consumed_record.get("full_name") or "").strip()
        if len(final_name) < 2:
            await release_otp_consumption(consumed_record["_id"])
            raise ValueError("Full name must be at least 2 characters.")

        pw_hash = hash_password(password)
        new_admin_doc = admin_document(
            full_name=final_name,
            email=normalized_email,
            password_hash=pw_hash,
            role="admin",
            is_active=True,
            is_verified=True,
            is_initial_admin=True,
        )

        try:
            created_admin = await create_admin(new_admin_doc)
        except DuplicateKeyError as exc:
            await invalidate_otp_record(consumed_record["_id"])
            if await email_exists(normalized_email):
                raise ConflictError("An administrator account with this email already exists.") from exc
            raise RegistrationClosedError("Administrator registration is currently closed.") from exc
        except PyMongoError:
            await release_otp_consumption(consumed_record["_id"])
            raise

        await invalidate_otp_record(consumed_record["_id"])
    except PyMongoError as exc:
        logger.exception("Database error while completing admin registration")
        raise DatabaseOperationError("Unable to complete admin registration due to a database error.") from exc

    admin_id = str(created_admin["_id"])
    try:
        await log_admin_action(
            admin_id=admin_id,
            admin_email=normalized_email,
            action="ADMIN_REGISTERED",
            target_type="admin",
            target_id=admin_id,
            details={"full_name": final_name, "verification": "email_otp"},
        )
    except PyMongoError:
        logger.warning("Failed to write audit log for new admin %s", normalized_email)

    serialized = serialize_admin(created_admin)
    return {
        "admin": serialized,
        "user": serialized,
    }


async def authenticate_admin(email: str, password: str) -> dict:
    """Authenticate an administrator from the `admins` collection and issue a JWT."""
    normalized_email = normalize_email(email)

    try:
        admin = await find_admin_by_email(normalized_email)
    except PyMongoError as exc:
        logger.exception("Database error during admin login lookup")
        raise DatabaseOperationError("Unable to process login due to a database error.") from exc

    if not admin:
        raise InvalidCredentialsError("Invalid administrator credentials.")

    pw_hash = admin.get("password_hash")
    if not pw_hash or not verify_password(password, pw_hash):
        raise InvalidCredentialsError("Invalid administrator credentials.")

    if admin.get("role") != "admin":
        raise AdminForbiddenError("Access denied. Administrator privileges required.")

    if not bool(admin.get("is_verified", False)):
        raise AdminForbiddenError("Administrator email verification is pending.")

    if not bool(admin.get("is_active", True)):
        raise AdminForbiddenError("This administrator account has been deactivated.")

    now = utc_now()
    try:
        updated_admin = await update_admin(
            str(admin["_id"]),
            {"last_login_at": now, "updated_at": now},
        )
    except PyMongoError as exc:
        logger.exception("Database error updating admin last_login_at")
        raise DatabaseOperationError("Unable to update login session.") from exc

    token = create_access_token(str(admin["_id"]), role="admin")
    admin_id = str(admin["_id"])
    try:
        await log_admin_action(
            admin_id=admin_id,
            admin_email=normalized_email,
            action="ADMIN_LOGIN",
            target_type="admin",
            target_id=admin_id,
            details={"method": "password"},
        )
    except PyMongoError:
        logger.warning("Failed to write login audit log for admin %s", normalized_email)

    serialized = serialize_admin(updated_admin or admin)
    return {
        "admin": serialized,
        "user": serialized,
        "token": token,
        "access_token": token,
        "token_type": "bearer",
    }


async def get_admin_profile(admin_id: str) -> dict:
    """Retrieve and serialize the authenticated administrator's profile."""
    try:
        admin = await find_admin_by_id(admin_id)
    except PyMongoError as exc:
        logger.exception("Database error retrieving admin profile")
        raise DatabaseOperationError("Unable to retrieve administrator profile.") from exc

    if not admin:
        raise InvalidCredentialsError("Administrator account not found.")
    if admin.get("role") != "admin":
        raise AdminForbiddenError("Access denied. Administrator privileges required.")
    if not bool(admin.get("is_active", True)):
        raise AdminForbiddenError("This administrator account has been deactivated.")
    if not bool(admin.get("is_verified", False)):
        raise AdminForbiddenError("Administrator account is not verified.")

    return serialize_admin(admin)


# ---------------------------------------------------------------------------
# Dashboard Aggregation Summary & Recent Activities
# ---------------------------------------------------------------------------
async def get_dashboard_summary() -> dict:
    """
    Aggregate platform summary metrics using MongoDB aggregation pipelines.
    Avoids double-counting users who share an email across `users` and `admins`.
    """
    try:
        users_summary = await aggregate_users_summary()
        startups_total = await count_startups()
        campaigns_summary = await aggregate_campaigns_summary()
        investments_summary = await aggregate_investments_summary()
        mock_aif_summary = await aggregate_mock_aif_summary()
    except PyMongoError as exc:
        logger.exception("Database error while aggregating admin dashboard summary")
        raise DatabaseOperationError(
            "Unable to load dashboard summary due to a database error."
        ) from exc

    payload = DashboardSummaryResponse(
        users=users_summary,
        startups={"total": startups_total},
        campaigns=campaigns_summary,
        investments=investments_summary,
        mock_aif=mock_aif_summary,
    )
    return payload.model_dump()


async def get_recent_activities(
    page: int = 1,
    limit: int = 8,
    action: Optional[str] = None,
    search: Optional[str] = None,
) -> dict:
    """Fetch recent administrator audit activities sorted by newest timestamp."""
    try:
        data = await fetch_recent_audit_logs(
            page=page,
            limit=limit,
            action=action,
            search=search,
        )
    except PyMongoError as exc:
        logger.exception("Database error while retrieving recent admin activities")
        raise DatabaseOperationError(
            "Unable to load recent administrator activities due to a database error."
        ) from exc

    return RecentActivitiesResponse(**data).model_dump()


# ---------------------------------------------------------------------------
# Overview Aggregation (Legacy Compatibility)
# ---------------------------------------------------------------------------
async def get_admin_overview() -> dict:
    db = get_db()

    # 1. Users + role breakdown
    total_users = await db.users.count_documents({})
    role_counts = {"founder": 0, "investor": 0, "admin": 0}
    active_users = 0
    inactive_users = 0

    async for u in db.users.find({}, {"role": 1, "is_active": 1}):
        role = u.get("role", "investor")
        if role in role_counts:
            role_counts[role] += 1
        else:
            role_counts[role] = role_counts.get(role, 0) + 1
        if u.get("is_active", True):
            active_users += 1
        else:
            inactive_users += 1

    # 2. Startups & Campaigns
    total_startups = await db.startups.count_documents({})
    total_campaigns = await db.campaigns.count_documents({})
    campaign_status_counts = {"Active": 0, "Closed": 0, "Draft": 0}

    async for c in db.campaigns.find({}, {"status": 1}):
        norm = _normalize_campaign_status(c.get("status"))
        campaign_status_counts[norm] = campaign_status_counts.get(norm, 0) + 1

    # 3. Investment Commitments
    total_commitments = await db.investment_commitments.count_documents({})
    total_committed_amount = 0.0
    investment_status_counts: dict[str, int] = {}
    commitments_with_ref: list[dict] = []

    async for inv in db.investment_commitments.find({}).sort("created_at", -1):
        amt = float(inv.get("amount_committed", 0) or 0)
        total_committed_amount += amt
        st = inv.get("status") or "Unknown"
        investment_status_counts[st] = investment_status_counts.get(st, 0) + 1
        ref = (inv.get("mock_aif_ref") or inv.get("aif_reference") or "").strip()
        if ref:
            commitments_with_ref.append(inv)

    # 4. Mock AIF records (combine mock_aif collection + commitment references)
    mock_aif_docs = await db.mock_aif.find({}).sort("created_at", -1).to_list(length=500)
    seen_refs = set()
    recent_mock_aif = []

    for doc in mock_aif_docs:
        ref = (doc.get("aif_reference") or doc.get("mock_aif_ref") or "").strip()
        if ref:
            seen_refs.add(ref)
        recent_mock_aif.append({
            "_id": str(doc["_id"]),
            "aif_reference": ref,
            "amount_invested": float(doc.get("amount_invested", 0) or 0),
            "equity_allocated": float(doc.get("equity_allocated", 0) or 0),
            "status": doc.get("status", "Recorded"),
            "allocation_date": _to_iso(doc.get("allocation_date") or doc.get("created_at")),
        })

    for c_doc in commitments_with_ref:
        ref = (c_doc.get("mock_aif_ref") or c_doc.get("aif_reference") or "").strip()
        if ref and ref not in seen_refs:
            seen_refs.add(ref)
            recent_mock_aif.append({
                "_id": str(c_doc["_id"]),
                "aif_reference": ref,
                "amount_invested": float(c_doc.get("amount_committed", 0) or 0),
                "equity_allocated": float(c_doc.get("equity_expected", 0) or 0),
                "status": c_doc.get("status", "Sent_to_Merchant_Banker"),
                "allocation_date": _to_iso(c_doc.get("commitment_date") or c_doc.get("created_at")),
            })

    recent_mock_aif.sort(key=lambda x: x.get("allocation_date", ""), reverse=True)

    # 5. Latest 10 Audit Logs
    audit_cursor = db.admin_audit_logs.find({}).sort("created_at", -1).limit(10)
    recent_audit_logs = [serialize_audit_log(d) async for d in audit_cursor]

    return {
        "users": {
            "total": total_users,
            "active": active_users,
            "inactive": inactive_users,
            "by_role": role_counts,
        },
        "startups": {
            "total": total_startups,
        },
        "campaigns": {
            "total": total_campaigns,
            "by_status": campaign_status_counts,
        },
        "investments": {
            "total_commitments": total_commitments,
            "total_committed_amount": total_committed_amount,
            "by_status": investment_status_counts,
        },
        "mock_aif": {
            "total": len(recent_mock_aif),
            "recent": recent_mock_aif[:10],
        },
        "recent_audit_logs": recent_audit_logs,
    }


# ---------------------------------------------------------------------------
# Users Management
# ---------------------------------------------------------------------------
async def list_users(
    search: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    page: int = 1,
    limit: int = 50,
) -> dict:
    db = get_db()
    query: dict = {}

    if role and role != "all":
        query["role"] = role.lower().strip()
    if is_active is not None:
        query["is_active"] = is_active
    if search and search.strip():
        regex = {"$regex": search.strip(), "$options": "i"}
        query["$or"] = [{"name": regex}, {"email": regex}]

    total = await db.users.count_documents(query)
    skip = max(page - 1, 0) * limit
    cursor = db.users.find(query).sort("created_at", -1).skip(skip).limit(limit)
    items = [serialize_user(doc) async for doc in cursor]

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
    }


async def update_user_status(
    user_id: str,
    is_active: bool,
    admin_user: dict,
) -> dict:
    db = get_db()
    if not ObjectId.is_valid(user_id):
        raise ValueError("Invalid user ID")

    if str(admin_user["_id"]) == user_id and not is_active:
        raise ValueError("Administrators cannot deactivate their own account.")

    target = await db.users.find_one({"_id": ObjectId(user_id)})
    if not target:
        raise ValueError("User not found")

    previous_status = bool(target.get("is_active", True))
    now = datetime.now(timezone.utc)

    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"is_active": is_active, "updated_at": now}},
    )
    updated = await db.users.find_one({"_id": ObjectId(user_id)})

    await log_admin_action(
        admin_id=str(admin_user["_id"]),
        admin_email=admin_user.get("email", ""),
        action="ACTIVATE_USER" if is_active else "DEACTIVATE_USER",
        target_type="user",
        target_id=user_id,
        details={
            "target_email": target.get("email"),
            "target_role": target.get("role"),
            "previous_is_active": previous_status,
            "new_is_active": is_active,
        },
    )

    return serialize_user(updated)


# ---------------------------------------------------------------------------
# Startups Inspection
# ---------------------------------------------------------------------------
async def list_startups(
    search: Optional[str] = None,
    sector: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
) -> dict:
    db = get_db()
    query: dict = {}

    if sector and sector != "all":
        query["sector"] = sector
    if search and search.strip():
        regex = {"$regex": search.strip(), "$options": "i"}
        query["$or"] = [
            {"brand_name": regex},
            {"legal_name": regex},
            {"founder_name": regex},
            {"founder_email": regex},
            {"city": regex},
        ]

    total = await db.startups.count_documents(query)
    skip = max(page - 1, 0) * limit
    docs = await db.startups.find(query).sort("created_at", -1).skip(skip).limit(limit).to_list(length=limit)

    # Resolve founder users if founder_name/email missing
    user_ids = []
    for d in docs:
        uid = d.get("founder_user_id") or d.get("user_id")
        if uid and ObjectId.is_valid(str(uid)):
            user_ids.append(ObjectId(str(uid)))
    users_map = {}
    if user_ids:
        async for u in db.users.find({"_id": {"$in": user_ids}}, {"name": 1, "email": 1}):
            users_map[str(u["_id"])] = u

    items = []
    for d in docs:
        uid = str(d.get("founder_user_id") or d.get("user_id") or "")
        founder = users_map.get(uid, {})
        items.append({
            "_id": str(d["_id"]),
            "founder_user_id": uid,
            "founder_name": d.get("founder_name") or founder.get("name", ""),
            "founder_email": d.get("founder_email") or founder.get("email", ""),
            "brand_name": d.get("brand_name", ""),
            "legal_name": d.get("legal_name", ""),
            "sector": d.get("sector", ""),
            "custom_sector": d.get("custom_sector"),
            "stage": d.get("stage", ""),
            "company_type": d.get("company_type", ""),
            "registration_number": d.get("registration_number") or d.get("company_registration_number") or "",
            "monthly_revenue": float(d.get("monthly_revenue", 0) or 0),
            "city": d.get("city", ""),
            "state": d.get("state", ""),
            "country": d.get("country", "India"),
            "website": d.get("website") or d.get("website_url") or "",
            "pitch_deck": d.get("pitch_deck") or d.get("pitch_deck_url") or "",
            "product_summary": d.get("product_summary") or d.get("product_details") or "",
            "traction_summary": d.get("traction_summary") or "",
            "created_at": _to_iso(d.get("created_at")),
        })

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
    }


# ---------------------------------------------------------------------------
# Campaigns Management
# ---------------------------------------------------------------------------
async def list_campaigns(
    search: Optional[str] = None,
    status: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
) -> dict:
    db = get_db()
    all_docs = await db.campaigns.find({}).sort("created_at", -1).to_list(length=500)

    startup_ids = [
        ObjectId(str(d["startup_id"]))
        for d in all_docs
        if d.get("startup_id") and ObjectId.is_valid(str(d["startup_id"]))
    ]
    startups_map = {}
    if startup_ids:
        async for s in db.startups.find({"_id": {"$in": startup_ids}}):
            startups_map[str(s["_id"])] = s

    users_map = {}
    async for u in db.users.find({}, {"name": 1, "email": 1}):
        users_map[str(u["_id"])] = u

    status_filter_norm = (status or "").strip().lower().replace(" ", "_")

    filtered = []
    for d in all_docs:
        raw_status = str(d.get("status") or "Draft")
        norm_status = (
            "Allocated"
            if raw_status.lower() == "allocated"
            else ("Cancelled" if raw_status.lower() == "cancelled" else _normalize_campaign_status(raw_status))
        )
        verif_status = str(d.get("verification_status") or "pending_review").lower()

        if status_filter_norm and status_filter_norm != "all":
            if status_filter_norm in ("pending_review", "approved", "rejected", "corrections_requested"):
                if verif_status != status_filter_norm:
                    continue
            elif norm_status.lower() != status_filter_norm:
                continue

        startup = startups_map.get(str(d.get("startup_id", "")), {})
        founder_uid = str(
            d.get("founder_id")
            or d.get("created_by_user_id")
            or startup.get("founder_user_id")
            or startup.get("user_id")
            or ""
        )
        founder_doc = users_map.get(founder_uid, {})
        founder_name = startup.get("founder_name") or founder_doc.get("name") or "Founder"
        title = d.get("title") or d.get("product_name") or "Untitled Campaign"
        brand_name = startup.get("brand_name") or startup.get("legal_name") or "—"
        industry = startup.get("custom_sector") or startup.get("sector") or ""

        if search and search.strip():
            q = search.strip().lower()
            if (
                q not in title.lower()
                and q not in brand_name.lower()
                and q not in founder_name.lower()
                and q not in str(d["_id"]).lower()
            ):
                continue

        goal = float(d.get("funding_goal") or d.get("target_amount") or 0)
        equity = float(d.get("equity_offered") or 0)
        pre_money = float(d.get("pre_money_valuation") or 0)
        post_money = float(d.get("post_money_valuation") or 0)
        if pre_money <= 0 and goal > 0 and equity > 0:
            post_money = round((goal * 100.0) / equity, 2)
            pre_money = max(0.0, round(post_money - goal, 2))
        elif post_money <= 0 and pre_money > 0:
            post_money = round(pre_money + goal, 2)

        filtered.append({
            "_id": str(d["_id"]),
            "campaign_id": str(d["_id"]),
            "startup_id": str(d.get("startup_id", "")),
            "startup_name": brand_name,
            "company_name": brand_name,
            "founder_name": founder_name,
            "sector": industry,
            "industry": industry,
            "title": title,
            "description": d.get("description") or d.get("pitch_story") or "",
            "funding_goal": goal,
            "funding_target": goal,
            "amount_raised": float(d.get("amount_raised") or d.get("raised_amount") or 0),
            "equity_offered": equity,
            "pre_money_valuation": pre_money,
            "post_money_valuation": post_money,
            "minimum_investment": float(d.get("minimum_investment") or d.get("min_investment") or 0),
            "maximum_investment": float(d.get("maximum_investment") or d.get("max_investment") or goal),
            "investors_count": int(d.get("investors_count", 0) or 0),
            "status": norm_status,
            "verification_status": verif_status,
            "review_reason": d.get("review_reason"),
            "has_pending_revision": bool(d.get("has_pending_revision", False)),
            "revision_status": d.get("revision_status"),
            "start_date": _to_iso(d.get("start_date")),
            "end_date": _to_iso(d.get("end_date") or d.get("deadline")),
            "submission_date": _to_iso(d.get("created_at")),
            "created_at": _to_iso(d.get("created_at")),
        })

    total = len(filtered)
    start_idx = max(page - 1, 0) * limit
    items = filtered[start_idx : start_idx + limit]

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
    }


async def get_campaign_detail_for_admin(campaign_id: str) -> dict:
    db = get_db()
    if not ObjectId.is_valid(campaign_id):
        raise ValueError("Invalid campaign ID")

    campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not campaign:
        raise ValueError("Campaign not found")

    startup = None
    sid = campaign.get("startup_id")
    if sid and ObjectId.is_valid(str(sid)):
        startup = await db.startups.find_one({"_id": ObjectId(str(sid))})
    startup = startup or {}

    founder_uid = str(
        campaign.get("founder_id")
        or campaign.get("created_by_user_id")
        or startup.get("founder_user_id")
        or startup.get("user_id")
        or ""
    )
    founder = None
    if founder_uid and ObjectId.is_valid(founder_uid):
        founder = await db.users.find_one({"_id": ObjectId(founder_uid)})
    founder = founder or {}

    goal = float(campaign.get("funding_goal") or campaign.get("target_amount") or 0)
    equity = float(campaign.get("equity_offered") or 0)
    pre_money = float(campaign.get("pre_money_valuation") or 0)
    post_money = float(campaign.get("post_money_valuation") or 0)
    if pre_money <= 0 and goal > 0 and equity > 0:
        post_money = round((goal * 100.0) / equity, 2)
        pre_money = max(0.0, round(post_money - goal, 2))
    elif post_money <= 0 and pre_money > 0:
        post_money = round(pre_money + goal, 2)

    docs_cursor = db.documents.find(
        {
            "$or": [
                {"startup_id": ObjectId(str(sid))} if sid and ObjectId.is_valid(str(sid)) else {"startup_id": str(sid or "")},
                {"startup_id": str(sid or "")},
            ]
        }
    ).sort("upload_date", -1)
    supporting_docs = []
    async for doc in docs_cursor:
        supporting_docs.append({
            "document_id": str(doc["_id"]),
            "document_name": doc.get("document_name", ""),
            "document_type": doc.get("document_type", ""),
            "document_category": doc.get("document_category", ""),
            "verification_status": doc.get("verification_status", "pending"),
            "visibility": doc.get("visibility", "Investor_Only"),
            "upload_date": _to_iso(doc.get("upload_date") or doc.get("created_at")),
        })

    audit_docs = await (
        db.admin_audit_logs.find({"target_id": campaign_id})
        .sort("created_at", -1)
        .to_list(length=50)
    )
    audit_history = [serialize_audit_log(a) for a in audit_docs]

    hq_parts = [
        startup.get("address") or startup.get("address_line1"),
        startup.get("city"),
        startup.get("state"),
        startup.get("country"),
    ]
    headquarters = ", ".join([str(p) for p in hq_parts if p])

    return {
        "campaign_id": str(campaign["_id"]),
        "title": campaign.get("title") or campaign.get("product_name") or "Untitled Campaign",
        "status": str(campaign.get("status") or "Draft"),
        "verification_status": str(campaign.get("verification_status") or "pending_review"),
        "review_reason": campaign.get("review_reason"),
        "has_pending_revision": bool(campaign.get("has_pending_revision", False)),
        "revision_status": campaign.get("revision_status"),
        "revision_review_reason": campaign.get("revision_review_reason"),
        "pending_revision": campaign.get("pending_revision"),
        "submission_date": _to_iso(campaign.get("created_at")),
        "company_information": {
            "startup_id": str(startup.get("_id", "")),
            "legal_name": startup.get("legal_name", ""),
            "brand_name": startup.get("brand_name", ""),
            "cin": startup.get("registration_number") or startup.get("company_registration_number") or "",
            "company_type": startup.get("company_type", ""),
            "industry": startup.get("custom_sector") or startup.get("sector") or "",
            "description": startup.get("product_summary") or startup.get("product_details") or "",
            "headquarters": headquarters,
            "founder_name": startup.get("founder_name") or founder.get("name") or "",
            "founder_email": startup.get("founder_email") or founder.get("email") or "",
            "website": startup.get("website") or startup.get("website_url") or "",
        },
        "business_information": {
            "problem_statement": campaign.get("problem_statement") or startup.get("product_summary") or "",
            "proposed_solution": campaign.get("description") or campaign.get("pitch_story") or "",
            "products_and_services": campaign.get("product_details") or startup.get("product_details") or "",
            "business_model": startup.get("stage") or "",
            "target_audience": campaign.get("target_audience") or "Early-stage investors & enterprise/consumer customers",
            "market_opportunity": startup.get("traction_summary") or "",
            "competitive_advantage": campaign.get("competitive_advantage") or startup.get("traction_summary") or "",
        },
        "fundraising_information": {
            "funding_target": goal,
            "amount_raised": float(campaign.get("amount_raised") or campaign.get("raised_amount") or 0),
            "equity_offered": equity,
            "pre_money_valuation": pre_money,
            "post_money_valuation": post_money,
            "minimum_investment": float(campaign.get("minimum_investment") or campaign.get("min_investment") or 0),
            "maximum_investment": float(campaign.get("maximum_investment") or campaign.get("max_investment") or goal),
            "deadline": _to_iso(campaign.get("end_date") or campaign.get("deadline")),
            "use_of_funds": campaign.get("description") or campaign.get("pitch_story") or "",
        },
        "supporting_documents": {
            "legacy_pitch_deck_url": startup.get("pitch_deck_url") or startup.get("pitch_deck") or "",
            "documents": supporting_docs,
        },
        "audit_history": audit_history,
    }


async def review_campaign(
    *,
    campaign_id: str,
    decision: str,
    reason: Optional[str],
    admin_user: dict,
) -> dict:
    db = get_db()
    if not ObjectId.is_valid(campaign_id):
        raise ValueError("Invalid campaign ID")
    if decision not in ("approve", "reject", "request_corrections"):
        raise ValueError("Invalid campaign review decision")
    if decision in ("reject", "request_corrections") and (not reason or not reason.strip()):
        raise ValueError("Reason is required when rejecting or requesting corrections.")

    campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not campaign:
        raise ValueError("Campaign not found")

    prev_verif = str(campaign.get("verification_status") or "pending_review")
    next_verif = (
        "approved"
        if decision == "approve"
        else ("rejected" if decision == "reject" else "corrections_requested")
    )
    now = datetime.now(timezone.utc)

    await db.campaigns.update_one(
        {"_id": campaign["_id"]},
        {
            "$set": {
                "verification_status": next_verif,
                "review_reason": reason.strip() if reason else None,
                "reviewed_by": str(admin_user["_id"]),
                "reviewed_at": now,
                "updated_at": now,
            }
        },
    )

    await log_admin_action(
        admin_id=str(admin_user["_id"]),
        admin_email=admin_user.get("email", ""),
        action="REVIEW_CAMPAIGN",
        target_type="campaign",
        target_id=campaign_id,
        details={
            "previous_verification_status": prev_verif,
            "new_verification_status": next_verif,
            "reason": reason.strip() if reason else None,
        },
    )

    return {
        "campaign_id": campaign_id,
        "verification_status": next_verif,
        "review_reason": reason.strip() if reason else None,
        "reviewed_at": now.isoformat(),
    }


async def review_campaign_revision(
    *,
    campaign_id: str,
    decision: str,
    reason: Optional[str],
    admin_user: dict,
) -> dict:
    db = get_db()
    if not ObjectId.is_valid(campaign_id):
        raise ValueError("Invalid campaign ID")
    if decision not in ("approve", "reject"):
        raise ValueError("Revision decision must be approve or reject")
    if decision == "reject" and (not reason or not reason.strip()):
        raise ValueError("Reason is required when rejecting a pending revision")

    campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not campaign:
        raise ValueError("Campaign not found")

    pending = campaign.get("pending_revision")
    if not pending or not campaign.get("has_pending_revision"):
        raise ValueError("No pending financial revision found for this campaign")

    now = datetime.now(timezone.utc)
    if decision == "approve":
        raw_proposed = pending.get("raw_proposed") or {}
        set_fields: dict = {
            "has_pending_revision": False,
            "pending_revision": None,
            "revision_status": "approved",
            "revision_review_reason": reason.strip() if reason else None,
            "updated_at": now,
        }
        for k, val in raw_proposed.items():
            parsed = val
            if k == "end_date" and isinstance(val, str):
                parsed = datetime.fromisoformat(val)
            set_fields[k] = parsed
            if k == "funding_goal":
                set_fields["target_amount"] = float(parsed)
            elif k == "minimum_investment":
                set_fields["min_investment"] = float(parsed)
            elif k == "maximum_investment":
                set_fields["max_investment"] = float(parsed)
            elif k == "end_date":
                set_fields["deadline"] = parsed

        # Keep valuations consistent with approved financial terms
        from decimal import Decimal
        from models.campaign import derive_valuations

        eff_goal = Decimal(str(set_fields.get("funding_goal", campaign.get("funding_goal") or campaign.get("target_amount") or 0)))
        eff_eq = Decimal(str(set_fields.get("equity_offered", campaign.get("equity_offered") or 0)))
        explicit_pre = (
            Decimal(str(set_fields["pre_money_valuation"]))
            if set_fields.get("pre_money_valuation") is not None
            else (
                Decimal(str(campaign["pre_money_valuation"]))
                if campaign.get("pre_money_valuation") is not None
                else None
            )
        )
        pre_m, post_m = derive_valuations(eff_goal, eff_eq, explicit_pre)
        set_fields["pre_money_valuation"] = float(pre_m)
        set_fields["post_money_valuation"] = float(post_m)

        await db.campaigns.update_one(
            {"_id": campaign["_id"]},
            {
                "$set": set_fields,
                "$push": {
                    "revision_history": {
                        "revision_id": pending.get("revision_id"),
                        "status": "approved",
                        "reviewed_by": str(admin_user["_id"]),
                        "reason": reason.strip() if reason else None,
                        "reviewed_at": now.isoformat(),
                    }
                },
            },
        )
    else:
        await db.campaigns.update_one(
            {"_id": campaign["_id"]},
            {
                "$set": {
                    "has_pending_revision": False,
                    "pending_revision": None,
                    "revision_status": "rejected",
                    "revision_review_reason": reason.strip() if reason else None,
                    "updated_at": now,
                },
                "$push": {
                    "revision_history": {
                        "revision_id": pending.get("revision_id"),
                        "status": "rejected",
                        "reviewed_by": str(admin_user["_id"]),
                        "reason": reason.strip() if reason else None,
                        "reviewed_at": now.isoformat(),
                    }
                },
            },
        )

    await log_admin_action(
        admin_id=str(admin_user["_id"]),
        admin_email=admin_user.get("email", ""),
        action="REVIEW_CAMPAIGN_REVISION",
        target_type="campaign",
        target_id=campaign_id,
        details={
            "revision_id": pending.get("revision_id"),
            "decision": decision,
            "changes": pending.get("changes"),
            "reason": reason.strip() if reason else None,
        },
    )

    return await get_campaign_detail_for_admin(campaign_id)


PERMITTED_ADMIN_CAMPAIGN_FIELDS = {
    "title",
    "description",
    "funding_goal",
    "minimum_investment",
    "maximum_investment",
    "equity_offered",
    "end_date",
}


async def edit_campaign_as_admin(
    *,
    campaign_id: str,
    updates: dict,
    reason: str,
    admin_user: dict,
) -> dict:
    db = get_db()
    if not ObjectId.is_valid(campaign_id):
        raise ValueError("Invalid campaign ID")
    if not reason or not reason.strip():
        raise ValueError("Modification reason is required.")

    campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not campaign:
        raise ValueError("Campaign not found")

    clean_reason = reason.strip()
    now = datetime.now(timezone.utc)
    set_fields: dict = {}
    audit_entries: list[dict] = []

    for field, new_val in updates.items():
        if field not in PERMITTED_ADMIN_CAMPAIGN_FIELDS or new_val is None:
            continue
        prev_val = campaign.get(field)
        if prev_val == new_val:
            continue

        set_fields[field] = new_val
        if field == "funding_goal":
            set_fields["target_amount"] = float(new_val)
        elif field == "minimum_investment":
            set_fields["min_investment"] = float(new_val)
        elif field == "maximum_investment":
            set_fields["max_investment"] = float(new_val)
        elif field == "title":
            set_fields["product_name"] = str(new_val)
        elif field == "description":
            set_fields["pitch_story"] = str(new_val)
        elif field == "end_date":
            set_fields["deadline"] = new_val

        diff_record = {
            "admin_id": str(admin_user["_id"]),
            "campaign_id": campaign_id,
            "modified_field": field,
            "previous_value": _to_iso(prev_val) if isinstance(prev_val, datetime) else prev_val,
            "updated_value": _to_iso(new_val) if isinstance(new_val, datetime) else new_val,
            "modified_at": now.isoformat(),
            "reason": clean_reason,
        }
        audit_entries.append(diff_record)
        await log_admin_action(
            admin_id=str(admin_user["_id"]),
            admin_email=admin_user.get("email", ""),
            action="EDIT_CAMPAIGN_FIELD",
            target_type="campaign",
            target_id=campaign_id,
            details=diff_record,
        )

    if not set_fields:
        raise ValueError("No permitted campaign changes detected.")

    set_fields["updated_at"] = now
    await db.campaigns.update_one(
        {"_id": campaign["_id"]},
        {
            "$set": set_fields,
            "$push": {"edit_history": {"$each": audit_entries}},
        },
    )

    return await get_campaign_detail_for_admin(campaign_id)


async def update_campaign_status(
    campaign_id: str,
    new_status: str,
    admin_user: dict,
) -> dict:
    db = get_db()
    if not ObjectId.is_valid(campaign_id):
        raise ValueError("Invalid campaign ID")

    normalized = _normalize_campaign_status(new_status)
    if normalized not in ("Draft", "Active", "Closed"):
        raise ValueError("Invalid status. Must be Draft, Active, or Closed.")

    campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not campaign:
        raise ValueError("Campaign not found")

    prev_status = campaign.get("status", "Draft")
    now = datetime.now(timezone.utc)

    await db.campaigns.update_one(
        {"_id": ObjectId(campaign_id)},
        {"$set": {"status": normalized, "updated_at": now}},
    )

    await log_admin_action(
        admin_id=str(admin_user["_id"]),
        admin_email=admin_user.get("email", ""),
        action="UPDATE_CAMPAIGN_STATUS",
        target_type="campaign",
        target_id=campaign_id,
        details={
            "campaign_title": campaign.get("title") or campaign.get("product_name") or "",
            "previous_status": prev_status,
            "new_status": normalized,
        },
    )

    return {
        "_id": campaign_id,
        "status": normalized,
        "previous_status": prev_status,
        "updated_at": now.isoformat(),
    }


# ---------------------------------------------------------------------------
# Lookup Helpers for Investments & Mock AIF (Read-Only Monitoring)
# ---------------------------------------------------------------------------
async def _build_lookup_maps():
    db = get_db()
    investors_map: dict[str, dict] = {}
    users_map: dict[str, dict] = {}
    campaigns_map: dict[str, dict] = {}
    startups_map: dict[str, dict] = {}

    async for u in db.users.find({}, {"name": 1, "email": 1, "role": 1}):
        users_map[str(u["_id"])] = u

    async for inv in db.investors.find({}):
        investors_map[str(inv["_id"])] = inv

    async for s in db.startups.find({}, {"brand_name": 1, "legal_name": 1, "sector": 1}):
        startups_map[str(s["_id"])] = s

    async for c in db.campaigns.find({}, {"title": 1, "product_name": 1, "startup_id": 1, "status": 1}):
        campaigns_map[str(c["_id"])] = c

    return investors_map, users_map, campaigns_map, startups_map


def _resolve_investor(investor_id: str, investors_map: dict, users_map: dict) -> tuple[str, str]:
    inv = investors_map.get(investor_id)
    if inv:
        uid = str(inv.get("user_id", ""))
        u = users_map.get(uid, {})
        name = inv.get("full_name") or u.get("name") or "Investor"
        email = u.get("email") or ""
        return name, email
    u = users_map.get(investor_id)
    if u:
        return u.get("name", "Investor"), u.get("email", "")
    return f"Investor ({investor_id[-6:]})", ""


def _resolve_campaign(campaign_id: str, campaigns_map: dict, startups_map: dict) -> tuple[str, str]:
    c = campaigns_map.get(campaign_id)
    if not c:
        return f"Campaign ({campaign_id[-6:]})", "—"
    title = c.get("title") or c.get("product_name") or "Untitled Campaign"
    s = startups_map.get(str(c.get("startup_id", "")), {})
    startup_name = s.get("brand_name") or s.get("legal_name") or "—"
    return title, startup_name


async def list_investments(
    search: Optional[str] = None,
    status: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
) -> dict:
    db = get_db()
    investors_map, users_map, campaigns_map, startups_map = await _build_lookup_maps()

    docs = await db.investment_commitments.find({}).sort("created_at", -1).to_list(length=500)
    filtered = []

    for d in docs:
        st = d.get("status") or "Pending"
        if status and status != "all" and st.lower() != status.strip().lower():
            continue

        inv_id = str(d.get("investor_id", ""))
        camp_id = str(d.get("campaign_id", ""))
        investor_name, investor_email = _resolve_investor(inv_id, investors_map, users_map)
        campaign_title, startup_name = _resolve_campaign(camp_id, campaigns_map, startups_map)
        mock_ref = d.get("mock_aif_ref") or d.get("aif_reference") or ""

        if search and search.strip():
            q = search.strip().lower()
            if (
                q not in investor_name.lower()
                and q not in investor_email.lower()
                and q not in campaign_title.lower()
                and q not in startup_name.lower()
                and q not in mock_ref.lower()
            ):
                continue

        filtered.append({
            "_id": str(d["_id"]),
            "investor_id": inv_id,
            "investor_name": investor_name,
            "investor_email": investor_email,
            "campaign_id": camp_id,
            "campaign_title": campaign_title,
            "startup_name": startup_name,
            "amount_committed": float(d.get("amount_committed", 0) or 0),
            "equity_expected": float(d.get("equity_expected", 0) or 0),
            "mock_aif_ref": mock_ref,
            "status": st,
            "commitment_date": _to_iso(d.get("commitment_date") or d.get("created_at")),
            "created_at": _to_iso(d.get("created_at")),
        })

    total = len(filtered)
    start_idx = max(page - 1, 0) * limit
    items = filtered[start_idx : start_idx + limit]

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
    }


async def list_mock_aif(
    search: Optional[str] = None,
    status: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
) -> dict:
    db = get_db()
    investors_map, users_map, campaigns_map, startups_map = await _build_lookup_maps()

    records = []
    seen_refs = set()

    # 1. Records from mock_aif collection
    async for d in db.mock_aif.find({}).sort("created_at", -1):
        ref = (d.get("aif_reference") or d.get("mock_aif_ref") or "").strip()
        if ref:
            seen_refs.add(ref)
        inv_id = str(d.get("investor_id", ""))
        camp_id = str(d.get("campaign_id", ""))
        investor_name, investor_email = _resolve_investor(inv_id, investors_map, users_map)
        campaign_title, startup_name = _resolve_campaign(camp_id, campaigns_map, startups_map)

        records.append({
            "_id": str(d["_id"]),
            "aif_reference": ref,
            "commitment_id": str(d.get("commitment_id", "")),
            "investor_id": inv_id,
            "investor_name": investor_name,
            "investor_email": investor_email,
            "campaign_id": camp_id,
            "campaign_title": campaign_title,
            "startup_name": startup_name,
            "amount_invested": float(d.get("amount_invested") or d.get("amount_committed") or 0),
            "equity_allocated": float(d.get("equity_allocated") or d.get("equity_expected") or 0),
            "status": d.get("status", "Recorded"),
            "allocation_date": _to_iso(d.get("allocation_date") or d.get("created_at")),
        })

    # 2. Commitments that carry a mock_aif_ref not already in mock_aif collection
    async for c in db.investment_commitments.find({}).sort("created_at", -1):
        ref = (c.get("mock_aif_ref") or c.get("aif_reference") or "").strip()
        if not ref or ref in seen_refs:
            continue
        seen_refs.add(ref)
        inv_id = str(c.get("investor_id", ""))
        camp_id = str(c.get("campaign_id", ""))
        investor_name, investor_email = _resolve_investor(inv_id, investors_map, users_map)
        campaign_title, startup_name = _resolve_campaign(camp_id, campaigns_map, startups_map)

        records.append({
            "_id": str(c["_id"]),
            "aif_reference": ref,
            "commitment_id": str(c["_id"]),
            "investor_id": inv_id,
            "investor_name": investor_name,
            "investor_email": investor_email,
            "campaign_id": camp_id,
            "campaign_title": campaign_title,
            "startup_name": startup_name,
            "amount_invested": float(c.get("amount_committed", 0) or 0),
            "equity_allocated": float(c.get("equity_expected", 0) or 0),
            "status": c.get("status", "Sent_to_Merchant_Banker"),
            "allocation_date": _to_iso(c.get("commitment_date") or c.get("created_at")),
        })

    filtered = []
    for rec in records:
        if status and status != "all" and rec["status"].lower() != status.strip().lower():
            continue
        if search and search.strip():
            q = search.strip().lower()
            if (
                q not in rec["aif_reference"].lower()
                and q not in rec["investor_name"].lower()
                and q not in rec["campaign_title"].lower()
                and q not in rec["startup_name"].lower()
            ):
                continue
        filtered.append(rec)

    filtered.sort(key=lambda x: x.get("allocation_date", ""), reverse=True)
    total = len(filtered)
    start_idx = max(page - 1, 0) * limit
    items = filtered[start_idx : start_idx + limit]

    return {
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
    }


# ---------------------------------------------------------------------------
# Audit Logs
# ---------------------------------------------------------------------------
async def list_audit_logs(
    action: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 25,
) -> dict:
    try:
        return await fetch_recent_audit_logs(
            page=page,
            limit=limit,
            action=action,
            search=search,
        )
    except PyMongoError as exc:
        logger.exception("Database error while listing audit logs")
        raise DatabaseOperationError("Unable to retrieve audit logs due to a database error.") from exc


# ---------------------------------------------------------------------------
# Existing KYC Verification Handlers (with Audit Logging)
# ---------------------------------------------------------------------------
async def get_pending_registrations(status_filter: Optional[str] = None) -> list:
    db = get_db()
    if status_filter and status_filter != "all":
        query: dict = {"registration_status": status_filter.strip()}
    else:
        query = {
            "$or": [
                {"registration_status": "pending_admin_review"},
                {"registration_status": "pending", "kyc_status": "pending"},
            ]
        }

    registrations = (
        await db.pending_registrations.find(query)
        .sort("created_at", -1)
        .to_list(length=100)
    )
    return [serialize_pending_registration(item) for item in registrations]


async def get_registration_details(registration_id: str) -> dict:
    db = get_db()
    reg_object_id = validate_registration_id(registration_id)
    registration = await db.pending_registrations.find_one({"_id": reg_object_id})
    if not registration:
        raise ValueError("Registration not found")

    docs = await db.kyc_documents.find({"registration_id": reg_object_id}).to_list(length=10)
    serialized = serialize_pending_registration(registration)
    serialized["documents"] = [serialize_kyc_document(doc) for doc in docs]
    return serialized


async def activate_registration_if_ready(registration_id: str):
    db = get_db()
    registration_object_id = validate_registration_id(registration_id)

    registration = await db.pending_registrations.find_one({
        "_id": registration_object_id,
        "registration_status": {"$in": ["pending", "pending_admin_review"]},
        "email_verified": True,
        "kyc_status": "approved",
    })
    if not registration:
        return None

    now = datetime.now(timezone.utc)
    final_reg_status = (
        "approved"
        if registration.get("investor_type") == "individual"
        else "completed"
    )

    existing_user = await db.users.find_one({"email": registration["email"]})
    if existing_user:
        await db.users.update_one(
            {"_id": existing_user["_id"]},
            {
                "$set": {
                    "kyc_status": "approved",
                    "email_verified": True,
                    "is_verified": True,
                    "updated_at": now,
                }
            },
        )
        await db.pending_registrations.update_one(
            {"_id": registration_object_id},
            {"$set": {"registration_status": final_reg_status, "updated_at": now}},
        )
        refreshed = await db.users.find_one({"_id": existing_user["_id"]})
        return serialize_user(refreshed or existing_user)

    new_user = user_document(
        name=registration["name"],
        email=registration["email"],
        hashed_password=registration["password_hash"],
        role=registration["role"],
        kyc_status="approved",
        investor_type=registration.get("investor_type"),
        phone=registration.get("phone"),
    )

    try:
        result = await db.users.insert_one(new_user)
        new_user["_id"] = result.inserted_id
    except DuplicateKeyError:
        existing_user = await db.users.find_one({"email": registration["email"]})
        if not existing_user:
            raise
        new_user = existing_user

    user_db_id = str(new_user["_id"])
    if registration.get("role") == "investor":
        existing_profile = await db.investor_profiles.find_one(
            {"user_id": {"$in": [ObjectId(user_db_id), user_db_id]}}
        )
        if not existing_profile:
            profile_doc = investor_profile_document(user_db_id, {
                "investor_type": registration.get("investor_type", "individual"),
                "full_name": registration.get("name"),
                "phone_no": registration.get("phone"),
                "country": registration.get("country", "India"),
                "state": registration.get("state"),
                "city": registration.get("city"),
                "address": registration.get("address"),
                "company_name": registration.get("company_name"),
                "company_type": registration.get("company_type"),
                "designation": registration.get("designation"),
                "employee_id": registration.get("employee_id"),
            })
            profile_doc["verification_status"] = "Approved"
            profile_doc["verified_at"] = now
            await db.investor_profiles.insert_one(profile_doc)

    await db.pending_registrations.update_one(
        {"_id": registration_object_id},
        {"$set": {"registration_status": final_reg_status, "updated_at": now}},
    )
    return serialize_user(new_user)


async def approve_kyc(registration_id: str, admin_user: Optional[dict] = None) -> dict:
    db = get_db()
    registration_object_id = validate_registration_id(registration_id)

    registration = await db.pending_registrations.find_one({
        "_id": registration_object_id,
        "registration_status": {"$in": ["pending", "pending_admin_review"]},
    })
    if not registration:
        raise ValueError("Pending registration not found")
    if registration.get("kyc_status") == "approved":
        raise ValueError("KYC is already approved")
    if not registration.get("email_verified", False):
        raise ValueError("Cannot approve application before email OTP verification.")

    if registration.get("investor_type") == "individual":
        if not registration.get("aadhaar_document_id") or not registration.get("pan_document_id"):
            raise ValueError("Both Aadhaar and PAN documents must be uploaded before approval.")
    elif not registration.get("document_ids"):
        raise ValueError("No KYC documents have been submitted")

    now = datetime.now(timezone.utc)
    reviewed_by = str(admin_user["_id"]) if admin_user else None
    reviewed_by_email = admin_user.get("email", "") if admin_user else None

    result = await db.pending_registrations.update_one(
        {
            "_id": registration_object_id,
            "registration_status": {"$in": ["pending", "pending_admin_review"]},
            "kyc_status": "pending",
        },
        {
            "$set": {
                "kyc_status": "approved",
                "rejection_reason": None,
                "reviewed_by": reviewed_by,
                "reviewed_by_email": reviewed_by_email,
                "reviewed_at": now,
                "updated_at": now,
            }
        },
    )
    if result.modified_count == 0:
        raise ValueError("Registration status has changed. Refresh and try again.")

    await db.kyc_documents.update_many(
        {"registration_id": registration_object_id},
        {
            "$set": {
                "verification_status": "approved",
                "reviewed_by": reviewed_by,
                "reviewed_at": now,
                "rejection_reason": None,
                "updated_at": now,
            }
        },
    )

    user = await activate_registration_if_ready(registration_id)

    if admin_user:
        await log_admin_action(
            admin_id=str(admin_user["_id"]),
            admin_email=admin_user.get("email", ""),
            action="APPROVE_KYC",
            target_type="pending_registration",
            target_id=registration_id,
            details={
                "email": registration.get("email"),
                "investor_type": registration.get("investor_type"),
                "company_name": registration.get("company_name"),
                "account_activated": bool(user),
            },
        )

    if user:
        return {
            "message": "KYC approved and account activated.",
            "account_activated": True,
            "user": user,
        }
    return {
        "message": "KYC approved. Waiting for email verification.",
        "account_activated": False,
    }


async def reject_kyc(
    registration_id: str,
    reason: str,
    admin_user: Optional[dict] = None,
) -> dict:
    db = get_db()
    registration_object_id = validate_registration_id(registration_id)

    if not reason or not reason.strip():
        raise ValueError("Rejection reason is required")

    registration = await db.pending_registrations.find_one({
        "_id": registration_object_id,
        "registration_status": {"$in": ["pending", "pending_admin_review"]},
    })
    if not registration:
        raise ValueError("Pending registration not found")

    now = datetime.now(timezone.utc)
    reviewed_by = str(admin_user["_id"]) if admin_user else None
    reviewed_by_email = admin_user.get("email", "") if admin_user else None
    clean_reason = reason.strip()

    result = await db.pending_registrations.update_one(
        {
            "_id": registration_object_id,
            "registration_status": {"$in": ["pending", "pending_admin_review"]},
        },
        {
            "$set": {
                "kyc_status": "rejected",
                "registration_status": "rejected",
                "rejection_reason": clean_reason,
                "reviewed_by": reviewed_by,
                "reviewed_by_email": reviewed_by_email,
                "reviewed_at": now,
                "updated_at": now,
            }
        },
    )
    if result.modified_count == 0:
        raise ValueError("Registration status has changed. Refresh and try again.")

    await db.kyc_documents.update_many(
        {"registration_id": registration_object_id},
        {
            "$set": {
                "verification_status": "rejected",
                "reviewed_by": reviewed_by,
                "reviewed_at": now,
                "rejection_reason": clean_reason,
                "updated_at": now,
            }
        },
    )

    if admin_user:
        await log_admin_action(
            admin_id=str(admin_user["_id"]),
            admin_email=admin_user.get("email", ""),
            action="REJECT_KYC",
            target_type="pending_registration",
            target_id=registration_id,
            details={
                "email": registration.get("email"),
                "investor_type": registration.get("investor_type"),
                "reason": clean_reason,
            },
        )

    return {
        "message": "KYC verification rejected.",
        "registration_id": registration_id,
        "kyc_status": "rejected",
        "rejection_reason": clean_reason,
    }
