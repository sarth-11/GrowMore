from fastapi import APIRouter
from controllers.v1 import campaign_controller

router = APIRouter(prefix="/campaigns", tags=["Campaigns"])

router.get("")(campaign_controller.list_campaigns)
router.get("/{campaign_id}")(campaign_controller.get_campaign)
