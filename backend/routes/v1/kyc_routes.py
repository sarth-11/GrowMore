from typing import Optional
from fastapi import (
    APIRouter,
    Cookie,
    Depends,
    File,
    Form,
    Header,
    UploadFile,
)
from fastapi.responses import FileResponse

from middleware.auth_middleware import require_admin
from services.kyc_service import (
    get_kyc_document_file,
    get_registration_documents,
    upload_kyc_document,
)
from utils.response import success


router = APIRouter(
    prefix="/kyc",
    tags=["KYC"],
)


@router.post("/upload")
async def upload_document(
    registration_id: str = Form(...),
    document_type: str = Form("general"),
    file: UploadFile = File(...),
    upload_token: Optional[str] = Header(default=None, alias="X-Upload-Token"),
    onboarding_token: Optional[str] = Cookie(default=None),
):
    resolved_token = upload_token or onboarding_token or ""
    result = await upload_kyc_document(
        registration_id=registration_id,
        upload_token=resolved_token,
        file=file,
        document_type=document_type,
    )

    return success(
        result,
        "KYC document uploaded successfully",
    )


@router.get("/registrations/{registration_id}/documents")
async def view_registration_documents(
    registration_id: str,
    current_admin: dict = Depends(require_admin),
):
    result = await get_registration_documents(registration_id)

    return success(
        result,
        "KYC documents retrieved successfully",
    )


@router.get("/documents/{document_id}/download")
async def download_kyc_document(
    document_id: str,
    current_admin: dict = Depends(require_admin),
):
    file_path, original_filename, content_type = await get_kyc_document_file(document_id)
    return FileResponse(
        path=str(file_path),
        filename=original_filename,
        media_type=content_type,
    )
