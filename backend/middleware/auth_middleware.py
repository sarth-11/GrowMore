from bson import ObjectId
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from config.database import get_db
from repositories.admin_repository import find_admin_by_id
from utils.jwt import decode_access_token, decode_access_token_payload

bearer = HTTPBearer(auto_error=False)


def _extract_token(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None,
) -> str | None:
    if credentials and credentials.credentials:
        return credentials.credentials
    return request.cookies.get("access_token")


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
):
    token = _extract_token(request, credentials)
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    user_id = decode_access_token(token)
    if not user_id or not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    db = get_db()
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    if not user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is deactivated")

    return user


def require_role(*roles: str):
    async def _check(current_user=Depends(get_current_user)):
        if current_user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Forbidden")
        if not current_user.get("is_active", True):
            raise HTTPException(status_code=403, detail="Account is deactivated")
        return current_user
    return _check


async def get_current_admin(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> dict:
    """
    Authenticate an administrator using the `admins` collection.
    Rejects missing/invalid tokens (401) and non-admin/inactive/unverified accounts (403).
    """
    token = _extract_token(request, credentials)
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")

    payload = decode_access_token_payload(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    admin_id = payload.get("sub") or payload.get("user_id")
    if not admin_id or not ObjectId.is_valid(str(admin_id)):
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    token_role = payload.get("role")
    if token_role is not None and token_role != "admin":
        raise HTTPException(status_code=403, detail="Admin privileges required")

    admin = await find_admin_by_id(str(admin_id))
    if not admin:
        # Distinguish a valid platform user token from an unknown/forged session
        db = get_db()
        existing_user = await db.users.find_one({"_id": ObjectId(str(admin_id))}, {"role": 1})
        if existing_user:
            raise HTTPException(status_code=403, detail="Admin privileges required")
        raise HTTPException(status_code=401, detail="Administrator session not found")

    if admin.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin privileges required")
    if not admin.get("is_verified", False):
        raise HTTPException(status_code=403, detail="Admin account is not verified")
    if not admin.get("is_active", True):
        raise HTTPException(status_code=403, detail="Admin account is deactivated")

    return admin


async def require_admin(current_admin: dict = Depends(get_current_admin)) -> dict:
    """Strict Admin RBAC dependency backed by the `admins` collection."""
    return current_admin


async def require_investor(current_user=Depends(get_current_user)):
    """Require authenticated investor with approved KYC status before granting dashboard/API access."""
    if current_user.get("role") != "investor":
        raise HTTPException(status_code=403, detail="Forbidden")
    if not current_user.get("is_active", True):
        raise HTTPException(status_code=403, detail="Account is deactivated")

    kyc_status = current_user.get("kyc_status")
    if kyc_status in (
        "pending",
        "pending_email_verification",
        "pending_document_upload",
        "pending_admin_review",
        "rejected",
    ):
        raise HTTPException(
            status_code=403,
            detail="Administrator approval is required before accessing the investor dashboard.",
        )
    if current_user.get("investor_type") == "individual" and kyc_status != "approved":
        raise HTTPException(
            status_code=403,
            detail="Administrator approval is required before accessing the investor dashboard.",
        )
    return current_user


require_founder = require_role("founder")
require_verified = require_role("founder", "investor", "admin")
