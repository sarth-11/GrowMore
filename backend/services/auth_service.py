import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional
from bson import ObjectId
from fastapi import UploadFile

from config.database import get_db
from models.user import user_document, serialize_user
from models.pending_registration import (
    pending_registration_document,
    serialize_pending_registration,
)
from models.email_verification import email_verification_document
from models.investor_profile import investor_profile_document
from models.kyc_document import serialize_kyc_document
from models.startup import startup_document

from utils.password import hash_password, verify_password
from utils.jwt import create_access_token
from utils.otp import generate_otp
from utils.email import send_otp_email

from validators.auth_validators import (
    InvestorIndividualRegister,
    InvestorStartupRegister,
    StartupRegister,
)


MAX_OTP_ATTEMPTS = 5
OTP_EXPIRY_SECONDS = 120
OTP_RESEND_COOLDOWN_SECONDS = 30
UPLOAD_TOKEN_EXPIRY_MINUTES = 60
STARTUP_DOCS_DIR = Path("uploads/startup_docs")

ALLOWED_DOC_TYPES = {
    "product_details": {".pdf": "application/pdf"},
    "traction_summary": {".pdf": "application/pdf"},
    "pitch_deck": {
        ".pdf": "application/pdf",
        ".ppt": "application/vnd.ms-powerpoint",
        ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    },
}


def hash_otp(otp: str) -> str:
    return hashlib.sha256(otp.encode()).hexdigest()


async def save_startup_document(file: UploadFile, field_name: str) -> str:
    if not file or not file.filename:
        return ""

    file_ext = Path(file.filename).suffix.lower()
    allowed_map = ALLOWED_DOC_TYPES.get(field_name, {})

    if file_ext not in allowed_map:
        allowed_names = "/".join(allowed_map.keys())
        raise ValueError(
            f"Invalid file type for {field_name.replace('_', ' ').title()}. Allowed: {allowed_names}"
        )

    # Read and check size (max 15MB)
    content = await file.read()
    if not content:
        raise ValueError(f"Uploaded file for {field_name} is empty.")
    if len(content) > 15 * 1024 * 1024:
        raise ValueError(f"File size for {field_name} exceeds maximum 15MB limit.")

    STARTUP_DOCS_DIR.mkdir(parents=True, exist_ok=True)
    unique_name = f"{uuid.uuid4().hex}_{Path(file.filename).name}"
    target_path = STARTUP_DOCS_DIR / unique_name
    target_path.write_bytes(content)

    return str(target_path)


async def register_user(
    name: str,
    email: str,
    password: str,
    role: str,
    phone: Optional[str] = None,
    extra_data: Optional[dict] = None,
    initial_status: str = "pending",
    issue_upload_token_immediately: bool = True,
) -> dict:
    db = get_db()
    email = email.lower().strip()

    if role not in ["founder", "investor", "startup"]:
        raise ValueError("Invalid registration role")

    # Map 'startup' to founder role if submitted
    normalized_role = "founder" if role in ["founder", "startup"] else "investor"

    # Check whether email already exists in permanent users
    if await db.users.find_one({"email": email}):
        raise ValueError("Email already registered")

    # Check whether registration is already pending
    existing = await db.pending_registrations.find_one({
        "email": email,
        "registration_status": {
            "$in": [
                "pending",
                "pending_email_verification",
                "pending_document_upload",
                "pending_admin_review",
            ]
        },
    })

    if existing:
        existing_status = existing.get("registration_status", "pending")
        if existing_status == "pending_admin_review":
            raise ValueError(
                "An application with this email has already been submitted and is awaiting administrator verification."
            )
        if existing_status == "pending_document_upload":
            raise ValueError(
                "Email verification is already complete for this application. Please continue with document upload."
            )

        # If pending and unverified, refresh fields & re-issue 120s OTP instead of blocking forever
        otp = generate_otp()
        registration_id = str(existing["_id"])
        now = datetime.now(timezone.utc)
        update_fields = {
            "name": name,
            "password_hash": hash_password(password),
            "phone": phone,
            "updated_at": now,
        }
        if extra_data:
            update_fields.update(extra_data)
        await db.pending_registrations.update_one(
            {"_id": existing["_id"]},
            {"$set": update_fields},
        )

        await db.email_verifications.delete_many({"registration_id": registration_id})
        verification_doc = email_verification_document(
            registration_id=registration_id,
            email=email,
            otp_hash=hash_otp(otp),
            ttl_seconds=OTP_EXPIRY_SECONDS,
            resend_cooldown_seconds=OTP_RESEND_COOLDOWN_SECONDS,
        )
        await db.email_verifications.insert_one(verification_doc)
        await send_otp_email(email, name, otp)

        return {
            "message": "Registration already initiated. A new verification OTP has been sent to your email.",
            "registration_id": registration_id,
            "email": email,
            "registration_status": existing_status,
            "expires_in_seconds": OTP_EXPIRY_SECONDS,
        }

    # Create temporary registration document
    doc = pending_registration_document(
        name=name,
        email=email,
        hashed_password=hash_password(password),
        role=normalized_role,
        phone=phone,
        extra_data=extra_data,
        registration_status=initial_status,
    )

    result = await db.pending_registrations.insert_one(doc)
    registration_id = str(result.inserted_id)

    # Generate OTP (120 seconds expiry)
    otp = generate_otp()

    verification_doc = email_verification_document(
        registration_id=registration_id,
        email=email,
        otp_hash=hash_otp(otp),
        ttl_seconds=OTP_EXPIRY_SECONDS,
        resend_cooldown_seconds=OTP_RESEND_COOLDOWN_SECONDS,
    )
    await db.email_verifications.insert_one(verification_doc)

    upload_token: Optional[str] = None
    if issue_upload_token_immediately:
        upload_token = secrets.token_urlsafe(32)
        upload_token_hash = hashlib.sha256(upload_token.encode()).hexdigest()
        upload_token_expires_at = datetime.now(timezone.utc) + timedelta(
            minutes=UPLOAD_TOKEN_EXPIRY_MINUTES
        )

        await db.pending_registrations.update_one(
            {"_id": result.inserted_id},
            {
                "$set": {
                    "upload_token_hash": upload_token_hash,
                    "upload_token_expires_at": upload_token_expires_at,
                }
            },
        )

    # Send OTP email
    await send_otp_email(email, name, otp)

    response_data = {
        "message": "Registration submitted. Please verify your email.",
        "registration_id": registration_id,
        "email": email,
        "registration_status": initial_status,
        "expires_in_seconds": OTP_EXPIRY_SECONDS,
    }
    if upload_token is not None:
        response_data["upload_token"] = upload_token
    return response_data


async def register_investor_individual(data: InvestorIndividualRegister) -> dict:
    extra_data = {
        "investor_type": "individual",
        "state": data.state,
        "city": data.city,
        "country": data.country,
        "company_name": data.company_name,
        "designation": data.designation,
        "employee_id": data.employee_id,
        "address": data.address,
    }
    return await register_user(
        name=data.name,
        email=data.email,
        password=data.password,
        role="investor",
        phone=data.phone,
        extra_data=extra_data,
        initial_status="pending_email_verification",
        issue_upload_token_immediately=False,
    )


async def register_investor_startup(data: InvestorStartupRegister) -> dict:
    extra_data = {
        "investor_type": "startup",
        "company_name": data.company_name,
        "company_type": data.company_type,
        "designation": data.designation,
        "registration_number": data.registration_number,
        "company_registration_number": data.registration_number,
        "state": data.state,
        "city": data.city,
        "country": data.country,
        "address": data.address,
    }
    return await register_user(
        name=data.name,
        email=data.email,
        password=data.password,
        role="investor",
        phone=data.phone,
        extra_data=extra_data,
    )


async def register_startup(
    data: StartupRegister,
    product_details_file: Optional[UploadFile] = None,
    traction_summary_file: Optional[UploadFile] = None,
    pitch_deck_file: Optional[UploadFile] = None,
) -> dict:
    product_path = ""
    traction_path = ""
    deck_path = ""

    if product_details_file:
        product_path = await save_startup_document(product_details_file, "product_details")
    if traction_summary_file:
        traction_path = await save_startup_document(traction_summary_file, "traction_summary")
    if pitch_deck_file:
        deck_path = await save_startup_document(pitch_deck_file, "pitch_deck")

    extra_data = {
        "brand_name": data.brand_name,
        "legal_name": data.legal_name,
        "sector": data.sector,
        "custom_sector": data.custom_sector,
        "stage": data.stage,
        "company_type": data.company_type,
        "registration_number": data.registration_number,
        "company_registration_number": data.registration_number,
        "state": data.state,
        "city": data.city,
        "country": data.country,
        "monthly_revenue": data.monthly_revenue,
        "website": data.website,
        "address": data.address,
        "product_details": product_path,
        "traction_summary": traction_path,
        "pitch_deck": deck_path,
    }

    return await register_user(
        name=data.brand_name,
        email=data.email,
        password=data.password,
        role="founder",
        phone=data.phone,
        extra_data=extra_data,
    )


async def verify_email(
    email: str,
    user_id: Optional[str] = None,
    otp: str = "",
) -> dict:
    db = get_db()
    email = email.lower().strip()

    # Find pending registration by ID or email
    query: dict = {
        "email": email,
        "registration_status": {"$in": ["pending", "pending_email_verification"]},
    }
    if user_id and ObjectId.is_valid(user_id):
        query["_id"] = ObjectId(user_id)

    registration = await db.pending_registrations.find_one(query)

    if not registration:
        raise ValueError("Pending registration not found. Please register first.")

    if registration.get("email_verified", False):
        raise ValueError("Email already verified.")

    user_reg_id = str(registration["_id"])

    # Find active OTP challenge
    verification = await db.email_verifications.find_one({
        "registration_id": user_reg_id,
        "email": email,
        "consumed_at": None,
    })

    if not verification:
        raise ValueError("OTP not found. Please request a new OTP.")

    expiry = verification["expires_at"]
    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)

    if datetime.now(timezone.utc) > expiry:
        raise ValueError("OTP has expired. Please request a new OTP.")

    attempts = verification.get("attempts", 0)
    if attempts >= MAX_OTP_ATTEMPTS:
        raise ValueError("Maximum OTP attempts reached. Please request a new OTP.")

    await db.email_verifications.update_one(
        {"_id": verification["_id"]},
        {"$inc": {"attempts": 1}},
    )

    submitted_hash = hash_otp(otp)
    if not hmac.compare_digest(submitted_hash, verification["otp_hash"]):
        raise ValueError("Invalid OTP. Please check the 6-digit code.")

    now = datetime.now(timezone.utc)

    # Mark OTP consumed (single-use)
    await db.email_verifications.update_one(
        {"_id": verification["_id"]},
        {"$set": {"verified_at": now, "consumed_at": now}},
    )

    # Individual Investor workflow: advance to document upload stage WITHOUT granting dashboard access
    if registration.get("investor_type") == "individual":
        upload_token = secrets.token_urlsafe(32)
        upload_token_hash = hashlib.sha256(upload_token.encode()).hexdigest()
        upload_token_expires_at = now + timedelta(minutes=UPLOAD_TOKEN_EXPIRY_MINUTES)

        await db.pending_registrations.update_one(
            {"_id": registration["_id"]},
            {
                "$set": {
                    "email_verified": True,
                    "registration_status": "pending_document_upload",
                    "kyc_status": "pending",
                    "upload_token_hash": upload_token_hash,
                    "upload_token_expires_at": upload_token_expires_at,
                    "updated_at": now,
                }
            },
        )
        registration["email_verified"] = True
        registration["registration_status"] = "pending_document_upload"
        registration["kyc_status"] = "pending"
        registration["updated_at"] = now

        return {
            "message": "Email verified successfully. Please upload your Aadhaar and PAN documents.",
            "requires_document_upload": True,
            "registration_id": user_reg_id,
            "registration_status": "pending_document_upload",
            "upload_token": upload_token,
            "registration": serialize_pending_registration(registration),
        }

    # Preserve existing non-individual flows
    await db.pending_registrations.update_one(
        {"_id": registration["_id"]},
        {"$set": {"email_verified": True, "updated_at": now}},
    )

    # Create permanent user document in users collection
    existing_user = await db.users.find_one({"email": email})
    if not existing_user:
        user_doc_data = {
            "name": registration["name"],
            "email": email,
            "password_hash": registration["password_hash"],
            "role": registration["role"],
            "phone": registration.get("phone"),
            "email_verified": True,
            "kyc_status": "approved",
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        res_u = await db.users.insert_one(user_doc_data)
        user_db_id = str(res_u.inserted_id)
        user_doc_data["_id"] = res_u.inserted_id
        final_user = user_doc_data

        # Create linked investor profile or startup record
        if registration["role"] == "investor":
            inv_doc = investor_profile_document(user_db_id, registration)
            await db.investor_profiles.insert_one(inv_doc)
        elif registration["role"] == "founder":
            s_doc = startup_document(user_db_id, registration)
            await db.startups.insert_one(s_doc)
    else:
        user_db_id = str(existing_user["_id"])
        final_user = existing_user

    registration["email_verified"] = True
    registration["updated_at"] = now

    token = create_access_token(user_db_id)

    return {
        "message": "Email verified successfully.",
        "user": serialize_user(final_user),
        "token": token,
        "registration": serialize_pending_registration(registration),
    }


async def resend_otp(user_id: Optional[str] = None, email: Optional[str] = None) -> dict:
    db = get_db()

    query: dict = {
        "registration_status": {"$in": ["pending", "pending_email_verification"]},
    }
    if user_id and ObjectId.is_valid(user_id):
        query["_id"] = ObjectId(user_id)
    elif email:
        query["email"] = email.lower().strip()
    else:
        raise ValueError("Either registration ID or email is required")

    registration = await db.pending_registrations.find_one(query)

    if not registration:
        raise ValueError("Pending registration not found")

    if registration.get("email_verified", False):
        raise ValueError("Email is already verified for this registration.")

    reg_id_str = str(registration["_id"])
    reg_email = registration["email"]
    reg_name = registration["name"]

    now = datetime.now(timezone.utc)
    existing_otp = await db.email_verifications.find_one({
        "registration_id": reg_id_str,
        "consumed_at": None,
    })
    if existing_otp and existing_otp.get("resend_available_at"):
        resend_at = existing_otp["resend_available_at"]
        if resend_at.tzinfo is None:
            resend_at = resend_at.replace(tzinfo=timezone.utc)
        if now < resend_at:
            wait_seconds = max(1, int((resend_at - now).total_seconds()))
            raise ValueError(
                f"Please wait {wait_seconds} seconds before requesting another OTP."
            )

    otp = generate_otp()

    await db.email_verifications.delete_many({"registration_id": reg_id_str})

    verification_doc = email_verification_document(
        registration_id=reg_id_str,
        email=reg_email,
        otp_hash=hash_otp(otp),
        ttl_seconds=OTP_EXPIRY_SECONDS,
        resend_cooldown_seconds=OTP_RESEND_COOLDOWN_SECONDS,
    )
    await db.email_verifications.insert_one(verification_doc)
    await send_otp_email(reg_email, reg_name, otp)

    return {
        "message": "A new OTP has been sent to your email.",
        "expires_in_seconds": OTP_EXPIRY_SECONDS,
        "resend_cooldown_seconds": OTP_RESEND_COOLDOWN_SECONDS,
    }


async def _validate_onboarding_registration(
    registration_id: str,
    onboarding_token: str,
) -> dict:
    if not ObjectId.is_valid(registration_id):
        raise ValueError("Invalid registration ID.")
    if not onboarding_token:
        raise ValueError("Missing onboarding verification token.")

    db = get_db()
    registration = await db.pending_registrations.find_one({"_id": ObjectId(registration_id)})
    if not registration:
        raise ValueError("Registration application not found.")

    stored_hash = registration.get("upload_token_hash")
    if not stored_hash:
        raise ValueError("Onboarding upload session is inactive or already submitted.")

    submitted_hash = hashlib.sha256(onboarding_token.encode()).hexdigest()
    if not hmac.compare_digest(submitted_hash, stored_hash):
        raise ValueError("Unauthorized access to registration application.")

    expiry = registration.get("upload_token_expires_at")
    if not expiry:
        raise ValueError("Onboarding session expired.")
    if expiry.tzinfo is None:
        expiry = expiry.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) >= expiry:
        raise ValueError("Onboarding upload session has expired. Please restart or request verification.")

    return registration


async def get_individual_investor_onboarding_status(
    registration_id: str,
    onboarding_token: str,
) -> dict:
    registration = await _validate_onboarding_registration(registration_id, onboarding_token)
    db = get_db()
    docs = await db.kyc_documents.find(
        {"registration_id": ObjectId(registration_id)}
    ).to_list(length=10)
    serialized_docs = [serialize_kyc_document(doc) for doc in docs]

    aadhaar_doc = next(
        (doc for doc in serialized_docs if doc["_id"] == str(registration.get("aadhaar_document_id"))),
        None,
    )
    pan_doc = next(
        (doc for doc in serialized_docs if doc["_id"] == str(registration.get("pan_document_id"))),
        None,
    )

    return {
        "registration": serialize_pending_registration(registration),
        "aadhaar_document": aadhaar_doc,
        "pan_document": pan_doc,
    }


async def submit_individual_investor_application(
    registration_id: str,
    onboarding_token: str,
) -> dict:
    registration = await _validate_onboarding_registration(registration_id, onboarding_token)

    if registration.get("investor_type") != "individual":
        raise ValueError("Invalid registration type for individual investor submission.")
    if not registration.get("email_verified", False):
        raise ValueError("Email OTP verification must be completed before submission.")
    if registration.get("registration_status") != "pending_document_upload":
        raise ValueError("Application is not in the document upload stage.")

    aadhaar_id = registration.get("aadhaar_document_id")
    pan_id = registration.get("pan_document_id")
    if not aadhaar_id or not pan_id:
        raise ValueError("Both Aadhaar and PAN documents must be uploaded before final submission.")

    db = get_db()
    if not ObjectId.is_valid(str(aadhaar_id)) or not ObjectId.is_valid(str(pan_id)):
        raise ValueError("Uploaded document references are invalid.")

    aadhaar_exists = await db.kyc_documents.find_one(
        {"_id": ObjectId(str(aadhaar_id)), "registration_id": ObjectId(registration_id)}
    )
    pan_exists = await db.kyc_documents.find_one(
        {"_id": ObjectId(str(pan_id)), "registration_id": ObjectId(registration_id)}
    )
    if not aadhaar_exists or not pan_exists:
        raise ValueError("Both Aadhaar and PAN documents must be uploaded before final submission.")

    now = datetime.now(timezone.utc)
    result = await db.pending_registrations.update_one(
        {
            "_id": ObjectId(registration_id),
            "registration_status": "pending_document_upload",
            "email_verified": True,
        },
        {
            "$set": {
                "registration_status": "pending_admin_review",
                "kyc_status": "pending",
                "submitted_for_review_at": now,
                "upload_token_hash": None,
                "upload_token_expires_at": None,
                "updated_at": now,
            }
        },
    )
    if result.modified_count == 0:
        raise ValueError("Registration state changed. Refresh and check status.")

    updated = await db.pending_registrations.find_one({"_id": ObjectId(registration_id)})
    return {
        "message": (
            "Your registration has been submitted successfully. Your documents and information are "
            "awaiting administrator verification. You will receive access after approval."
        ),
        "registration": serialize_pending_registration(updated),
    }


async def login_user(email: str, password: str) -> dict:
    db = get_db()
    email = email.lower().strip()

    user = await db.users.find_one({"email": email})

    if not user:
        pending = await db.pending_registrations.find_one({"email": email})
        if pending and pending.get("password_hash") and verify_password(password, pending["password_hash"]):
            reg_status = pending.get("registration_status", "pending")
            if reg_status == "pending_email_verification":
                raise ValueError("Email verification is pending. Please verify your email OTP first.")
            if reg_status == "pending_document_upload":
                raise ValueError(
                    "Your email is verified, but Aadhaar and PAN documents must be uploaded and submitted before login."
                )
            if reg_status in ("pending", "pending_admin_review"):
                raise ValueError(
                    "Your registration has been submitted and is awaiting administrator verification."
                )
            if reg_status == "rejected":
                reason = pending.get("rejection_reason") or "Please contact support."
                raise ValueError(f"Your investor application was rejected. Reason: {reason}")
        raise ValueError("Invalid email or password")

    if not user.get("password_hash"):
        raise ValueError("Invalid email or password")

    if not verify_password(password, user["password_hash"]):
        raise ValueError("Invalid email or password")

    if not user.get("email_verified", False):
        raise ValueError("Email verification is pending. Please verify your email first.")

    if not user.get("is_active", True):
        raise ValueError("Your account is currently inactive. Contact support.")

    if user.get("role") == "investor" and user.get("kyc_status") in (
        "pending",
        "pending_email_verification",
        "pending_document_upload",
        "pending_admin_review",
        "rejected",
    ):
        raise ValueError(
            "Administrator approval is required before signing in to the investor dashboard."
        )

    token = create_access_token(str(user["_id"]))

    return {
        "user": serialize_user(user),
        "token": token,
    }


# OAuth Authentication
import urllib.parse
import httpx
from config.settings import settings


def get_oauth_authorization_url(provider: str, redirect_uri: Optional[str] = None) -> str:
    provider = provider.lower()
    if not redirect_uri:
        redirect_uri = f"{settings.BACKEND_URL.rstrip('/')}/api/v1/auth/oauth/{provider}/callback"

    if provider == "google":
        params = {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "select_account",
        }
        return f"https://accounts.google.com/o/oauth2/v2/auth?{urllib.parse.urlencode(params)}"

    elif provider == "linkedin":
        params = {
            "response_type": "code",
            "client_id": settings.LINKEDIN_CLIENT_ID,
            "redirect_uri": redirect_uri,
            "scope": "openid profile email",
        }
        return f"https://www.linkedin.com/oauth/v2/authorization?{urllib.parse.urlencode(params)}"

    elif provider == "github":
        params = {
            "client_id": settings.GITHUB_CLIENT_ID,
            "redirect_uri": redirect_uri,
            "scope": "user:email read:user",
        }
        return f"https://github.com/login/oauth/authorize?{urllib.parse.urlencode(params)}"

    else:
        raise ValueError(f"Unsupported OAuth provider: {provider}")


async def handle_oauth_callback(
    provider: str,
    code: str,
    redirect_uri: Optional[str] = None,
) -> dict:
    provider = provider.lower()
    if not redirect_uri:
        redirect_uri = f"{settings.BACKEND_URL.rstrip('/')}/api/v1/auth/oauth/{provider}/callback"

    email = None
    name = None

    async with httpx.AsyncClient(timeout=15.0) as client:
        if provider == "google":
            # 1. Exchange code for access token
            token_resp = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            if token_resp.status_code != 200:
                raise ValueError(f"Google token exchange failed: {token_resp.text}")
            token_data = token_resp.json()
            access_token = token_data.get("access_token")

            # 2. Fetch user profile
            user_resp = await client.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if user_resp.status_code != 200:
                raise ValueError(f"Failed to fetch Google user info: {user_resp.text}")
            user_data = user_resp.json()
            email = user_data.get("email")
            name = user_data.get("name") or user_data.get("given_name")

        elif provider == "linkedin":
            # 1. Exchange code for access token
            token_resp = await client.post(
                "https://www.linkedin.com/oauth/v2/accessToken",
                data={
                    "grant_type": "authorization_code",
                    "code": code,
                    "client_id": settings.LINKEDIN_CLIENT_ID,
                    "client_secret": settings.LINKEDIN_CLIENT_SECRET,
                    "redirect_uri": redirect_uri,
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            if token_resp.status_code != 200:
                raise ValueError(f"LinkedIn token exchange failed: {token_resp.text}")
            token_data = token_resp.json()
            access_token = token_data.get("access_token")

            # 2. Fetch user profile via OIDC
            user_resp = await client.get(
                "https://api.linkedin.com/v2/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            if user_resp.status_code == 200:
                user_data = user_resp.json()
                email = user_data.get("email")
                name = user_data.get("name")
            else:
                # Fallback to legacy v2/me endpoint
                me_resp = await client.get(
                    "https://api.linkedin.com/v2/me",
                    headers={"Authorization": f"Bearer {access_token}"},
                )
                me_data = me_resp.json() if me_resp.status_code == 200 else {}
                name = f"{me_data.get('localizedFirstName', '')} {me_data.get('localizedLastName', '')}".strip()

                email_resp = await client.get(
                    "https://api.linkedin.com/v2/emailAddress?q=members&projection=(elements*(handle~))",
                    headers={"Authorization": f"Bearer {access_token}"},
                )
                if email_resp.status_code == 200:
                    elements = email_resp.json().get("elements", [])
                    if elements:
                        email = elements[0].get("handle~", {}).get("emailAddress")

        elif provider == "github":
            # 1. Exchange code for access token
            token_resp = await client.post(
                "https://github.com/login/oauth/access_token",
                json={
                    "client_id": settings.GITHUB_CLIENT_ID,
                    "client_secret": settings.GITHUB_CLIENT_SECRET,
                    "code": code,
                    "redirect_uri": redirect_uri,
                },
                headers={"Accept": "application/json"},
            )
            if token_resp.status_code != 200:
                raise ValueError(f"GitHub token exchange failed: {token_resp.text}")
            token_data = token_resp.json()
            access_token = token_data.get("access_token")
            if not access_token:
                raise ValueError(f"GitHub error: {token_data.get('error_description', 'No access token returned')}")

            # 2. Fetch user profile
            user_resp = await client.get(
                "https://api.github.com/user",
                headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
            )
            if user_resp.status_code != 200:
                raise ValueError(f"Failed to fetch GitHub user: {user_resp.text}")
            user_data = user_resp.json()
            name = user_data.get("name") or user_data.get("login")
            email = user_data.get("email")

            # 3. If email is private, query /user/emails
            if not email:
                emails_resp = await client.get(
                    "https://api.github.com/user/emails",
                    headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
                )
                if emails_resp.status_code == 200:
                    emails_data = emails_resp.json()
                    primary = next((e["email"] for e in emails_data if e.get("primary") and e.get("verified")), None)
                    if not primary and emails_data:
                        primary = emails_data[0].get("email")
                    email = primary

        else:
            raise ValueError(f"Unsupported OAuth provider: {provider}")

    if not email:
        raise ValueError(
            f"Could not retrieve a verified email address from {provider.capitalize()}. Please verify your account email."
        )

    email = email.lower().strip()
    if not name or not name.strip():
        name = email.split("@")[0].capitalize()

    # 3. Find or create user in MongoDB
    db = get_db()
    user = await db.users.find_one({"email": email})
    now = datetime.now(timezone.utc)

    if not user:
        new_user = {
            "name": name.strip(),
            "email": email,
            "password_hash": None,
            "role": "investor",
            "email_verified": True,
            "kyc_status": "approved",
            "is_active": True,
            "oauth_provider": provider,
            "created_at": now,
            "updated_at": now,
        }
        res = await db.users.insert_one(new_user)
        user_id = str(res.inserted_id)

        # Initialize linked investor profile
        inv_doc = investor_profile_document(user_id, {
            "full_name": name.strip(),
            "investor_type": "individual",
        })
        await db.investor_profiles.insert_one(inv_doc)
        user = new_user
        user["_id"] = res.inserted_id
    else:
        user_id = str(user["_id"])
        await db.users.update_one(
            {"_id": user["_id"]},
            {
                "$set": {
                    "updated_at": now,
                    "oauth_provider": provider,
                    "email_verified": True,
                    "is_active": True,
                }
            },
        )

    # 4. Issue PyJWT token
    jwt_token = create_access_token(user_id)

    return {
        "user": serialize_user(user),
        "token": jwt_token,
    }
