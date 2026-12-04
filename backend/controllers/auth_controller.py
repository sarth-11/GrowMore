import urllib.parse
from typing import Optional
from fastapi import Cookie, Response, Request, Depends, UploadFile, File, Form, Header, HTTPException, status
from fastapi.responses import RedirectResponse

from validators.auth_validators import (
    RegisterRequest,
    LoginRequest,
    VerifyOTPRequest,
    ResendOTPRequest,
    InvestorIndividualRegister,
    InvestorStartupRegister,
    StartupRegister,
)

from middleware.auth_middleware import get_current_user
from services import auth_service
from utils.response import success, error
from config.settings import settings


async def register(body: RegisterRequest, response: Response):
    try:
        result = await auth_service.register_user(
            body.name,
            body.email,
            body.password,
            body.role,
        )
        response.delete_cookie("access_token")
        return success(result, "Registration submitted. Please verify your email.", 201)
    except ValueError as e:
        return error(str(e))


async def register_investor_individual(body: InvestorIndividualRegister, response: Response):
    try:
        result = await auth_service.register_investor_individual(body)
        response.delete_cookie("access_token")
        return success(result, "Individual investor registered. Please verify your email.", 201)
    except ValueError as e:
        return error(str(e))


async def register_investor_startup(body: InvestorStartupRegister, response: Response):
    try:
        result = await auth_service.register_investor_startup(body)
        response.delete_cookie("access_token")
        return success(result, "Entity investor registered. Please verify your email.", 201)
    except ValueError as e:
        return error(str(e))


async def register_startup(
    email: str = Form(...),
    password: str = Form(...),
    brand_name: str = Form(...),
    legal_name: str = Form(...),
    sector: str = Form(...),
    custom_sector: Optional[str] = Form(None),
    phone: str = Form(...),
    stage: str = Form(...),
    company_type: str = Form(...),
    registration_number: str = Form(...),
    state: str = Form(...),
    city: str = Form(...),
    country: str = Form("India"),
    monthly_revenue: float = Form(...),
    website: str = Form(...),
    address: str = Form(...),
    product_details: Optional[UploadFile] = File(None),
    traction_summary: Optional[UploadFile] = File(None),
    pitch_deck: Optional[UploadFile] = File(None),
    response: Response = None,
):
    try:
        # Validate through Pydantic StartupRegister schema
        data = StartupRegister(
            email=email,
            password=password,
            brand_name=brand_name,
            legal_name=legal_name,
            sector=sector,
            custom_sector=custom_sector,
            phone=phone,
            stage=stage,
            company_type=company_type,
            registration_number=registration_number,
            state=state,
            city=city,
            country=country,
            monthly_revenue=monthly_revenue,
            website=website,
            address=address,
        )

        result = await auth_service.register_startup(
            data=data,
            product_details_file=product_details,
            traction_summary_file=traction_summary,
            pitch_deck_file=pitch_deck,
        )

        if response:
            response.delete_cookie("access_token")

        return success(result, "Startup registered. Please verify your email.", 201)

    except ValueError as e:
        return error(str(e))


async def login(body: LoginRequest, response: Response):
    try:
        result = await auth_service.login_user(
            body.email,
            body.password,
        )
        _set_cookie(response, result["token"])
        return success(result, "Login successful")
    except ValueError as e:
        return error(str(e), 401)


async def logout(response: Response):
    response.delete_cookie("access_token")
    return success(message="Logged out")


async def verify_email(body: VerifyOTPRequest, response: Response = None):
    try:
        result = await auth_service.verify_email(
            email=body.email,
            user_id=body.registration_id,
            otp=body.otp,
        )
        if response and result.get("token"):
            _set_cookie(response, result["token"])
        elif response and result.get("requires_document_upload") and result.get("upload_token"):
            response.delete_cookie("access_token")
            response.set_cookie(
                key="onboarding_token",
                value=result["upload_token"],
                httponly=True,
                secure=settings.ENVIRONMENT == "production",
                samesite="lax",
                path="/",
                max_age=3600,
            )
        return success(result, result.get("message", "Email verified successfully"))
    except ValueError as e:
        return error(str(e))


async def get_individual_investor_onboarding_status(
    registration_id: str,
    upload_token: Optional[str] = Header(default=None, alias="X-Upload-Token"),
    onboarding_token: Optional[str] = Cookie(default=None),
):
    try:
        resolved_token = upload_token or onboarding_token or ""
        result = await auth_service.get_individual_investor_onboarding_status(
            registration_id=registration_id,
            onboarding_token=resolved_token,
        )
        return success(result, "Registration status retrieved successfully")
    except ValueError as e:
        msg = str(e)
        code = 401 if "unauthorized" in msg.lower() or "token" in msg.lower() else 400
        return error(msg, status_code=code)


async def submit_individual_investor_application(
    registration_id: str,
    response: Response,
    upload_token: Optional[str] = Header(default=None, alias="X-Upload-Token"),
    onboarding_token: Optional[str] = Cookie(default=None),
):
    try:
        resolved_token = upload_token or onboarding_token or ""
        result = await auth_service.submit_individual_investor_application(
            registration_id=registration_id,
            onboarding_token=resolved_token,
        )
        response.delete_cookie("onboarding_token", path="/")
        return success(result, result["message"])
    except ValueError as e:
        msg = str(e)
        code = 401 if "unauthorized" in msg.lower() or "token" in msg.lower() else 400
        return error(msg, status_code=code)


async def resend_otp(body: ResendOTPRequest):
    try:
        result = await auth_service.resend_otp(
            user_id=body.registration_id,
            email=body.email,
        )
        return success(result, "OTP sent successfully")
    except ValueError as e:
        return error(str(e))


async def me(current_user=Depends(get_current_user)):
    from models.user import serialize_user
    return success(serialize_user(current_user))


def get_oauth_redirect_uri(provider: str, request: Optional[Request] = None) -> str:
    """
    Construct dynamic redirect_uri matching FastAPI route:
    http://localhost:8000/<exact_router_prefix>/oauth/{provider}/callback
    where exact_router_prefix is /api/v1/auth
    """
    base = str(request.base_url).rstrip("/") if request else settings.BACKEND_URL.rstrip("/")
    return f"{base}/api/v1/auth/oauth/{provider.lower()}/callback"


# OAuth Handlers
async def oauth_redirect(provider: str, request: Request):
    """
    Initiates OAuth flow by building provider authorization URL with dynamic redirect_uri
    and returning a 302 RedirectResponse to the provider.
    """
    try:
        provider = provider.lower()
        if provider not in ["google", "linkedin", "github"]:
            return error(f"Unsupported OAuth provider: {provider}", 400)

        redirect_uri = get_oauth_redirect_uri(provider, request)
        auth_url = auth_service.get_oauth_authorization_url(provider, redirect_uri)
        return RedirectResponse(url=auth_url, status_code=302)
    except ValueError as e:
        return error(str(e), 400)
    except Exception as e:
        return error(f"OAuth initialization failed: {str(e)}", 500)


async def oauth_callback(
    provider: str,
    request: Request,
    code: Optional[str] = None,
    error: Optional[str] = None,
):
    """
    Handles OAuth callback from Google, LinkedIn, or GitHub.
    Exchanges code for access token, retrieves user email and profile,
    finds or creates user in MongoDB, generates PyJWT token, sets cookie,
    and returns 302 RedirectResponse to {FRONTEND_URL}/auth/callback?token={jwt_token}.
    """
    provider = provider.lower()
    frontend_url = settings.FRONTEND_URL.rstrip("/")

    if error or not code:
        err_msg = error or "Authorization code not provided"
        return RedirectResponse(
            url=f"{frontend_url}/login?error={urllib.parse.quote(err_msg)}",
            status_code=302,
        )

    try:
        redirect_uri = get_oauth_redirect_uri(provider, request)
        result = await auth_service.handle_oauth_callback(
            provider=provider,
            code=code,
            redirect_uri=redirect_uri,
        )

        jwt_token = result["token"]
        target_url = f"{frontend_url}/auth/callback?token={jwt_token}"

        redirect_response = RedirectResponse(url=target_url, status_code=302)
        _set_cookie(redirect_response, jwt_token)
        return redirect_response

    except Exception as e:
        err_str = urllib.parse.quote(f"Authentication failed: {str(e)}")
        return RedirectResponse(
            url=f"{frontend_url}/login?error={err_str}",
            status_code=302,
        )


def _set_cookie(response: Response, token: str):
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=settings.ENVIRONMENT == "production",
        samesite="lax",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
