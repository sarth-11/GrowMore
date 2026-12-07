from datetime import datetime
from typing import Literal, Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from middleware.auth_middleware import require_admin
from services.admin_service import (
    DatabaseOperationError,
    edit_campaign_as_admin,
    get_admin_overview,
    get_campaign_detail_for_admin,
    get_dashboard_summary,
    get_recent_activities,
    list_users,
    update_user_status,
    list_startups,
    list_campaigns,
    review_campaign,
    review_campaign_revision,
    update_campaign_status,
    list_investments,
    list_mock_aif,
    list_audit_logs,
    get_pending_registrations,
    get_registration_details,
    approve_kyc,
    reject_kyc,
)
from utils.response import success, error


router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
)


class UpdateUserStatusRequest(BaseModel):
    is_active: bool


class UpdateCampaignStatusRequest(BaseModel):
    status: Literal["Draft", "Active", "Closed"]


class ReviewCampaignRequest(BaseModel):
    decision: Literal["approve", "reject", "request_corrections"]
    reason: Optional[str] = Field(default=None, max_length=1000)


class AdminEditCampaignRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    funding_goal: Optional[float] = Field(default=None, gt=0)
    minimum_investment: Optional[float] = Field(default=None, gt=0)
    maximum_investment: Optional[float] = Field(default=None, gt=0)
    equity_offered: Optional[float] = Field(default=None, gt=0, le=49.0)
    end_date: Optional[datetime] = None
    reason: str = Field(min_length=3, max_length=500)


class RejectKYCRequest(BaseModel):
    reason: str = Field(min_length=5, max_length=500)


# ---------------------------------------------------------------------------
# 1. Dashboard Summary, Recent Activities & Overview Metrics
# ---------------------------------------------------------------------------
@router.get("/dashboard/summary")
async def admin_dashboard_summary(admin=Depends(require_admin)):
    try:
        result = await get_dashboard_summary()
        return success(result, "Dashboard summary retrieved successfully")
    except DatabaseOperationError as exc:
        return error(str(exc), status_code=503)


@router.get("/dashboard/recent-activities")
async def admin_dashboard_recent_activities(
    page: int = Query(1, ge=1),
    limit: int = Query(8, ge=1, le=50),
    action: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    admin=Depends(require_admin),
):
    try:
        result = await get_recent_activities(
            page=page,
            limit=limit,
            action=action,
            search=search,
        )
        return success(result, "Recent administrator activities retrieved successfully")
    except DatabaseOperationError as exc:
        return error(str(exc), status_code=503)


@router.get("/overview")
async def admin_overview(admin=Depends(require_admin)):
    result = await get_admin_overview()
    return success(result, "Admin overview retrieved successfully")


# ---------------------------------------------------------------------------
# 2. Users Management
# ---------------------------------------------------------------------------
@router.get("/users")
async def admin_list_users(
    search: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    admin=Depends(require_admin),
):
    result = await list_users(search=search, role=role, is_active=is_active, page=page, limit=limit)
    return success(result, "Users retrieved successfully")


@router.patch("/users/{user_id}/status")
async def admin_update_user_status(
    user_id: str,
    body: UpdateUserStatusRequest,
    admin=Depends(require_admin),
):
    try:
        result = await update_user_status(user_id=user_id, is_active=body.is_active, admin_user=admin)
        return success(result, "User status updated successfully")
    except ValueError as exc:
        return error(str(exc), status_code=400)


# ---------------------------------------------------------------------------
# 3. Startups Inspection
# ---------------------------------------------------------------------------
@router.get("/startups")
async def admin_list_startups(
    search: Optional[str] = Query(None),
    sector: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    admin=Depends(require_admin),
):
    result = await list_startups(search=search, sector=sector, page=page, limit=limit)
    return success(result, "Startups retrieved successfully")


# ---------------------------------------------------------------------------
# 4. Campaigns Management
# ---------------------------------------------------------------------------
@router.get("/campaigns")
async def admin_list_campaigns(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    admin=Depends(require_admin),
):
    result = await list_campaigns(search=search, status=status, page=page, limit=limit)
    return success(result, "Campaigns retrieved successfully")


@router.get("/campaigns/{campaign_id}")
async def admin_get_campaign_detail(
    campaign_id: str,
    admin=Depends(require_admin),
):
    try:
        result = await get_campaign_detail_for_admin(campaign_id)
        return success(result, "Campaign details retrieved successfully")
    except ValueError as exc:
        status_code = 404 if "not found" in str(exc).lower() else 400
        return error(str(exc), status_code=status_code)


@router.post("/campaigns/{campaign_id}/review")
async def admin_review_campaign(
    campaign_id: str,
    body: ReviewCampaignRequest,
    admin=Depends(require_admin),
):
    try:
        result = await review_campaign(
            campaign_id=campaign_id,
            decision=body.decision,
            reason=body.reason,
            admin_user=admin,
        )
        return success(result, "Campaign review recorded successfully")
    except ValueError as exc:
        status_code = 404 if "not found" in str(exc).lower() else 400
        return error(str(exc), status_code=status_code)


class ReviewCampaignRevisionRequest(BaseModel):
    decision: Literal["approve", "reject"]
    reason: Optional[str] = Field(default=None, max_length=1000)


@router.post("/campaigns/{campaign_id}/revision/review")
async def admin_review_campaign_revision(
    campaign_id: str,
    body: ReviewCampaignRevisionRequest,
    admin=Depends(require_admin),
):
    try:
        result = await review_campaign_revision(
            campaign_id=campaign_id,
            decision=body.decision,
            reason=body.reason,
            admin_user=admin,
        )
        return success(result, f"Campaign revision {body.decision}d successfully")
    except ValueError as exc:
        status_code = 404 if "not found" in str(exc).lower() else 400
        return error(str(exc), status_code=status_code)


@router.patch("/campaigns/{campaign_id}/edit")
async def admin_edit_campaign(
    campaign_id: str,
    body: AdminEditCampaignRequest,
    admin=Depends(require_admin),
):
    try:
        updates = body.model_dump(exclude={"reason"}, exclude_none=True)
        result = await edit_campaign_as_admin(
            campaign_id=campaign_id,
            updates=updates,
            reason=body.reason,
            admin_user=admin,
        )
        return success(result, "Campaign updated with audit log")
    except ValueError as exc:
        status_code = 404 if "not found" in str(exc).lower() else 400
        return error(str(exc), status_code=status_code)


@router.patch("/campaigns/{campaign_id}/status")
async def admin_update_campaign_status(
    campaign_id: str,
    body: UpdateCampaignStatusRequest,
    admin=Depends(require_admin),
):
    try:
        result = await update_campaign_status(
            campaign_id=campaign_id,
            new_status=body.status,
            admin_user=admin,
        )
        return success(result, "Campaign status updated successfully")
    except ValueError as exc:
        return error(str(exc), status_code=400)


# ---------------------------------------------------------------------------
# 5. Investments Monitoring (Read-Only)
# ---------------------------------------------------------------------------
@router.get("/investments")
async def admin_list_investments(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    admin=Depends(require_admin),
):
    result = await list_investments(search=search, status=status, page=page, limit=limit)
    return success(result, "Investment commitments retrieved successfully")


# ---------------------------------------------------------------------------
# 6. Mock AIF Records Monitoring (Read-Only)
# ---------------------------------------------------------------------------
@router.get("/mock-aif")
async def admin_list_mock_aif(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=200),
    admin=Depends(require_admin),
):
    result = await list_mock_aif(search=search, status=status, page=page, limit=limit)
    return success(result, "Mock AIF records retrieved successfully")


# ---------------------------------------------------------------------------
# 7. Admin Audit Logs
# ---------------------------------------------------------------------------
@router.get("/audit-logs")
async def admin_list_audit_logs(
    action: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(25, ge=1, le=100),
    admin=Depends(require_admin),
):
    try:
        result = await list_audit_logs(action=action, search=search, page=page, limit=limit)
        return success(result, "Audit logs retrieved successfully")
    except DatabaseOperationError as exc:
        return error(str(exc), status_code=503)


# ---------------------------------------------------------------------------
# Existing Pending Registration KYC Routes
# ---------------------------------------------------------------------------
@router.get("/registrations/pending")
async def pending_registrations(
    status: Optional[str] = Query(None),
    admin=Depends(require_admin),
):
    try:
        result = await get_pending_registrations(status_filter=status)
        return success(result, "Pending registrations retrieved successfully")
    except ValueError as exc:
        return error(str(exc))


@router.get("/registrations/{registration_id}")
async def registration_details(registration_id: str, admin=Depends(require_admin)):
    try:
        result = await get_registration_details(registration_id)
        return success(result, "Registration details retrieved successfully")
    except ValueError as exc:
        return error(str(exc))


@router.post("/registrations/{registration_id}/approve")
async def approve_registration(registration_id: str, admin=Depends(require_admin)):
    try:
        result = await approve_kyc(registration_id, admin_user=admin)
        return success(result, "KYC approved successfully")
    except ValueError as exc:
        return error(str(exc))


@router.post("/registrations/{registration_id}/reject")
async def reject_registration(
    registration_id: str,
    body: RejectKYCRequest,
    admin=Depends(require_admin),
):
    try:
        result = await reject_kyc(registration_id=registration_id, reason=body.reason, admin_user=admin)
        return success(result, "KYC rejected successfully")
    except ValueError as exc:
        return error(str(exc))
