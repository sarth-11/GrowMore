from services import campaign_service
from utils.response import success, error


async def list_campaigns():
    campaigns = await campaign_service.get_live_campaigns()
    return success(campaigns)


async def get_campaign(campaign_id: str):
    campaign = await campaign_service.get_campaign_by_id(campaign_id)
    if not campaign:
        return error("Campaign not found", 404)
    return success(campaign)
