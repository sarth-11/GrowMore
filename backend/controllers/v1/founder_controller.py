from fastapi import Depends
from validators.founder_validators import StartupCreateRequest, StartupUpdateRequest
from validators.campaign_validators import CampaignCreateRequest, CampaignCloseRequest
from middleware.auth_middleware import require_founder
from services import founder_service, campaign_service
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
        return error(str(e))


async def get_my_campaigns(current_user=Depends(require_founder)):
    campaigns = await campaign_service.get_founder_campaigns(str(current_user["_id"]))
    return success(campaigns)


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
        return error(str(e))


async def get_my_commitments(current_user=Depends(require_founder)):
    commitments = await campaign_service.get_commitments_for_founder(
        str(current_user["_id"])
    )
    return success(commitments)
