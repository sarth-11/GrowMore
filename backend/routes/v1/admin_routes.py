import logging

from fastapi import APIRouter, Depends, status

from config.settings import settings
from middleware.auth_middleware import require_admin
from schemas.admin_schema import (
    AdminLoginRequest,
    AdminOTPVerificationRequest,
    AdminSignupCompletionRequest,
    AdminSignupRequest,
)
from services.admin_service import (
    AdminAuthError,
    AdminForbiddenError,
    ConflictError,
    DatabaseOperationError,
    EmailDeliveryError,
    InvalidCredentialsError,
    InvalidOTPError,
    InvalidRegistrationSessionError,
    OTPExpiredError,
    OTPNotFoundError,
    RateLimitError,
    RegistrationClosedError,
    TooManyAttemptsError,
    authenticate_admin,
    complete_admin_registration,
    get_admin_profile,
    request_admin_signup_otp,
    verify_admin_signup_otp,
)
from utils.response import error, success

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/admin",
    tags=["Admin Auth"],
)


def _map_auth_error(exc: AdminAuthError) -> tuple[int, str]:
    if isinstance(exc, (AdminForbiddenError, RegistrationClosedError)):
        return status.HTTP_403_FORBIDDEN, str(exc)
    if isinstance(exc, InvalidCredentialsError):
        return status.HTTP_401_UNAUTHORIZED, str(exc)
    if isinstance(exc, ConflictError):
        return status.HTTP_409_CONFLICT, str(exc)
    if isinstance(exc, (TooManyAttemptsError, RateLimitError)):
        return status.HTTP_429_TOO_MANY_REQUESTS, str(exc)
    if isinstance(exc, OTPNotFoundError):
        return status.HTTP_404_NOT_FOUND, str(exc)
    if isinstance(
        exc,
        (InvalidOTPError, OTPExpiredError, InvalidRegistrationSessionError),
    ):
        return status.HTTP_400_BAD_REQUEST, str(exc)
    if isinstance(exc, EmailDeliveryError):
        return status.HTTP_502_BAD_GATEWAY, str(exc)
    if isinstance(exc, DatabaseOperationError):
        return status.HTTP_503_SERVICE_UNAVAILABLE, str(exc)
    return status.HTTP_400_BAD_REQUEST, str(exc)


@router.post("/signup/request-otp")
async def admin_signup_request_otp(body: AdminSignupRequest):
    try:
        result = await request_admin_signup_otp(
            full_name=body.full_name,
            email=body.email,
        )
        return success(
            result,
            "Verification OTP sent successfully.",
        )
    except RateLimitError as exc:
        resp = error(str(exc), status_code=status.HTTP_429_TOO_MANY_REQUESTS)
        resp.headers["Retry-After"] = str(exc.retry_after)
        return resp
    except AdminAuthError as exc:
        code, msg = _map_auth_error(exc)
        return error(msg, status_code=code)
    except Exception:
        logger.exception("Unexpected error in admin_signup_request_otp")
        return error(
            "An unexpected error occurred while processing your OTP request.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@router.post("/signup/verify-otp")
async def admin_signup_verify_otp(body: AdminOTPVerificationRequest):
    try:
        result = await verify_admin_signup_otp(email=body.email, otp=body.otp)
        return success(
            result,
            "OTP verified successfully.",
        )
    except AdminAuthError as exc:
        code, msg = _map_auth_error(exc)
        return error(msg, status_code=code)
    except Exception:
        logger.exception("Unexpected error in admin_signup_verify_otp")
        return error(
            "An unexpected error occurred while verifying OTP.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@router.post("/signup/complete", status_code=status.HTTP_201_CREATED)
async def admin_signup_complete(body: AdminSignupCompletionRequest):
    try:
        result = await complete_admin_registration(
            email=body.email,
            registration_token=body.registration_token,
            password=body.password,
            full_name=body.full_name,
        )
        return success(
            result,
            "Administrator account created successfully. Please sign in.",
            status_code=status.HTTP_201_CREATED,
        )
    except ValueError as exc:
        return error(str(exc), status_code=status.HTTP_400_BAD_REQUEST)
    except AdminAuthError as exc:
        code, msg = _map_auth_error(exc)
        return error(msg, status_code=code)
    except Exception:
        logger.exception("Unexpected error in admin_signup_complete")
        return error(
            "An unexpected error occurred while completing registration.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@router.post("/login")
async def admin_login(body: AdminLoginRequest):
    try:
        result = await authenticate_admin(body.email, body.password)
        resp = success(result, "Administrator signed in successfully")
        resp.set_cookie(
            key="access_token",
            value=result["token"],
            httponly=True,
            secure=settings.ENVIRONMENT == "production",
            samesite="lax",
            path="/",
            max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )
        return resp
    except AdminAuthError as exc:
        code, msg = _map_auth_error(exc)
        return error(msg, status_code=code)
    except Exception:
        logger.exception("Unexpected error in admin_login")
        return error(
            "An unexpected error occurred during administrator sign-in.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@router.get("/me")
async def admin_me(admin: dict = Depends(require_admin)):
    try:
        profile = await get_admin_profile(str(admin["_id"]))
        return success(profile, "Administrator profile retrieved successfully")
    except AdminAuthError as exc:
        code, msg = _map_auth_error(exc)
        return error(msg, status_code=code)
    except Exception:
        logger.exception("Unexpected error in admin_me")
        return error(
            "An unexpected error occurred while retrieving administrator profile.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )


@router.post("/logout")
async def admin_logout():
    """
    Clear the httpOnly `access_token` cookie used by browser sessions.
    Note: JWT bearer tokens are stateless and remain valid until expiration.
    """
    resp = success(
        {"logged_out": True},
        "Administrator signed out. Session cookie cleared; stateless JWT bearer tokens remain valid until expiration.",
    )
    resp.delete_cookie(
        key="access_token",
        httponly=True,
        secure=settings.ENVIRONMENT == "production",
        samesite="lax",
        path="/",
    )
    return resp
