from typing import Literal, Optional
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from middleware.auth_middleware import (
    require_admin,
    require_founder,
    require_investor,
)
from services import document_service
from utils.response import success

router = APIRouter(tags=["Documents"])


class AdminDocumentReviewRequest(BaseModel):
    decision: Literal["verify", "reject", "request_resubmission"]
    reason: Optional[str] = None
    visibility: Optional[
        Literal["Public", "Investor_Only", "Admin_Only", "Founder_Only", "Restricted"]
    ] = None


# ---------------------------------------------------------------------------
# Founder Document Routes
# ---------------------------------------------------------------------------
@router.post("/founder/documents")
async def founder_upload_document(
    document_name: str = Form(...),
    document_type: str = Form(...),
    document_category: str = Form(...),
    visibility: str = Form("Investor_Only"),
    file: UploadFile = File(...),
    current_user=Depends(require_founder),
):
    doc = await document_service.upload_founder_document(
        founder_user=current_user,
        file=file,
        document_name=document_name,
        document_type=document_type,
        document_category=document_category,
        visibility=visibility,
    )
    return success(doc, "Document uploaded successfully", 201)


@router.get("/founder/documents")
async def founder_list_documents(current_user=Depends(require_founder)):
    docs = await document_service.list_founder_documents(current_user)
    return success(docs)


@router.post("/founder/documents/{document_id}/replace")
async def founder_replace_document(
    document_id: str,
    document_name: Optional[str] = Form(None),
    visibility: Optional[str] = Form(None),
    file: UploadFile = File(...),
    current_user=Depends(require_founder),
):
    doc = await document_service.replace_founder_document(
        document_id=document_id,
        founder_user=current_user,
        file=file,
        document_name=document_name,
        visibility=visibility,
    )
    return success(doc, "Document replaced cleanly")


@router.get("/founder/documents/{document_id}/download")
async def founder_download_document(
    document_id: str,
    current_user=Depends(require_founder),
):
    file_path, media_type, filename = await document_service.resolve_authorized_document_file(
        document_id=document_id,
        actor_role="founder",
        actor_user=current_user,
    )
    return FileResponse(path=str(file_path), media_type=media_type, filename=filename)


# ---------------------------------------------------------------------------
# Admin Document Routes
# ---------------------------------------------------------------------------
@router.get("/admin/documents")
async def admin_list_documents(
    startup_id: Optional[str] = Query(None),
    document_category: Optional[str] = Query(None),
    verification_status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    admin=Depends(require_admin),
):
    docs = await document_service.list_admin_documents(
        startup_id=startup_id,
        document_category=document_category,
        verification_status=verification_status,
        search=search,
    )
    return success(docs, "Company documents retrieved successfully")


@router.post("/admin/documents/{document_id}/review")
async def admin_review_document(
    document_id: str,
    body: AdminDocumentReviewRequest,
    admin=Depends(require_admin),
):
    doc = await document_service.review_admin_document(
        document_id=document_id,
        decision=body.decision,
        admin_user=admin,
        reason=body.reason,
        visibility=body.visibility,
    )
    return success(doc, f"Document marked as {doc['verification_status']}")


@router.get("/admin/documents/{document_id}/preview")
async def admin_preview_document(document_id: str, admin=Depends(require_admin)):
    file_path, media_type, _ = await document_service.resolve_authorized_document_file(
        document_id=document_id,
        actor_role="admin",
        actor_user=admin,
    )
    return FileResponse(path=str(file_path), media_type=media_type)


@router.get("/admin/documents/{document_id}/download")
async def admin_download_document(document_id: str, admin=Depends(require_admin)):
    file_path, media_type, filename = await document_service.resolve_authorized_document_file(
        document_id=document_id,
        actor_role="admin",
        actor_user=admin,
    )
    return FileResponse(path=str(file_path), media_type=media_type, filename=filename)


# ---------------------------------------------------------------------------
# Investor Document Routes (Strict Investment Relationship Authorization)
# ---------------------------------------------------------------------------
@router.get("/investor/documents")
async def investor_list_authorized_documents(
    startup_id: Optional[str] = Query(None),
    current_user=Depends(require_investor),
):
    docs = await document_service.list_investor_authorized_documents(
        investor_user=current_user,
        startup_id=startup_id,
    )
    return success(docs)


@router.get("/investor/documents/{document_id}/preview")
async def investor_preview_document(
    document_id: str,
    current_user=Depends(require_investor),
):
    file_path, media_type, _ = await document_service.resolve_authorized_document_file(
        document_id=document_id,
        actor_role="investor",
        actor_user=current_user,
    )
    return FileResponse(path=str(file_path), media_type=media_type)


@router.get("/investor/documents/{document_id}/download")
async def investor_download_document(
    document_id: str,
    current_user=Depends(require_investor),
):
    file_path, media_type, filename = await document_service.resolve_authorized_document_file(
        document_id=document_id,
        actor_role="investor",
        actor_user=current_user,
    )
    return FileResponse(path=str(file_path), media_type=media_type, filename=filename)
