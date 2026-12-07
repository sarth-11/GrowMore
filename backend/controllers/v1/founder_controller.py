from fastapi import Body, Depends, Query
from validators.founder_validators import StartupCreateRequest, StartupUpdateRequest
from validators.campaign_validators import (
    AifAllocationRequest,
    CampaignCreateRequest,
    CampaignCloseRequest,
    CampaignUpdateRequest,
)
from middleware.auth_middleware import require_founder
from services import aif_service, campaign_service, founder_service
from utils.response import success, error


async def create_startup(
    body: StartupCreateRequest,
    current_user=Depends(require_founder),
):
    try:
        startup = await founder_service.create_startup(
            str(current_user["_id"]), body.model_dump()
        )
        return success(startup, "Startup created", 201)
    except ValueError as e:
        return error(str(e))


async def get_my_startup(current_user=Depends(require_founder)):
    startup = await founder_service.get_startup_by_founder(str(current_user["_id"]))
    if not startup:
        return error("Startup not found", 404)
    return success(startup)


async def update_startup(
    body: StartupUpdateRequest,
    current_user=Depends(require_founder),
):
    try:
        updates = {k: v for k, v in body.model_dump().items() if v is not None}
        startup = await founder_service.update_startup(
            str(current_user["_id"]), updates
        )
        return success(startup, "Startup updated")
    except ValueError as e:
        return error(str(e))


async def launch_campaign(
    body: CampaignCreateRequest,
    current_user=Depends(require_founder),
):
    try:
        startup = await founder_service.get_startup_by_founder(str(current_user["_id"]))
        if not startup:
            return error("Register your startup before launching a campaign", 400)

        campaign = await campaign_service.launch_campaign(
            str(current_user["_id"]), startup["_id"], body.model_dump()
        )
        return success(campaign, "Campaign launched", 201)
    except ValueError as e:
        msg = str(e)
        status_code = 403 if "not authorized" in msg.lower() else 400
        return error(msg, status_code)


async def get_my_campaigns(current_user=Depends(require_founder)):
    campaigns = await campaign_service.get_founder_campaigns(str(current_user["_id"]))
    return success(campaigns)


async def get_my_campaign_detail(
    campaign_id: str,
    current_user=Depends(require_founder),
):
    try:
        campaign = await campaign_service.get_founder_campaign_by_id(
            campaign_id, str(current_user["_id"])
        )
        return success(campaign)
    except ValueError as e:
        msg = str(e)
        status_code = 403 if "not authorized" in msg.lower() else 404
        return error(msg, status_code)


async def update_my_campaign(
    campaign_id: str,
    body: CampaignUpdateRequest,
    current_user=Depends(require_founder),
):
    try:
        payload = body.model_dump(exclude_unset=True)
        updated = await campaign_service.update_founder_campaign(
            campaign_id, str(current_user["_id"]), payload
        )
        msg = (
            "Non-critical fields updated; critical financial changes submitted for admin review."
            if updated.get("has_pending_revision")
            else "Campaign updated successfully."
        )
        return success(updated, msg)
    except ValueError as e:
        msg = str(e)
        status_code = (
            403
            if "not authorized" in msg.lower()
            else (404 if "not found" in msg.lower() else 400)
        )
        return error(msg, status_code)


async def close_campaign(
    campaign_id: str,
    current_user=Depends(require_founder),
):
    try:
        campaign = await campaign_service.close_campaign(
            campaign_id, str(current_user["_id"])
        )
        return success(campaign, "Campaign closed")
    except ValueError as e:
        msg = str(e)
        status_code = 403 if "not authorized" in msg.lower() else 400
        return error(msg, status_code)


async def get_my_commitments(current_user=Depends(require_founder)):
    commitments = await campaign_service.get_commitments_for_founder(
        str(current_user["_id"])
    )
    return success(commitments)


async def get_my_outgoing_investments(current_user=Depends(require_founder)):
    investments = await founder_service.get_outgoing_investments_by_user(
        str(current_user["_id"])
    )
    return success(investments)


async def get_campaign_aif_preview(
    campaign_id: str,
    existing_shares: int | None = Query(default=None, gt=0),
    pre_money_valuation: float | None = Query(default=None, gt=0),
    current_user=Depends(require_founder),
):
    try:
        preview = await aif_service.get_campaign_aif_preview(
            campaign_id,
            str(current_user["_id"]),
            existing_shares_override=existing_shares,
            pre_money_override=pre_money_valuation,
        )
        return success(preview)
    except ValueError as e:
        msg = str(e)
        status_code = (
            403
            if "not authorized" in msg.lower()
            else (404 if "not found" in msg.lower() else 400)
        )
        return error(msg, status_code)


async def allocate_campaign_shares(
    campaign_id: str,
    body: AifAllocationRequest | None = Body(default=None),
    current_user=Depends(require_founder),
):
    try:
        result = await aif_service.execute_campaign_aif_allocation(
            campaign_id,
            str(current_user["_id"]),
            existing_shares_override=body.existing_shares if body else None,
            pre_money_override=body.pre_money_valuation if body else None,
        )
        return success(result, "Shares allocated successfully", 201)
    except ValueError as e:
        msg = str(e)
        status_code = (
            403
            if "not authorized" in msg.lower()
            else (404 if "not found" in msg.lower() else 400)
        )
        return error(msg, status_code)
