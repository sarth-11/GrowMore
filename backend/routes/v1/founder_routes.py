from fastapi import APIRouter
from controllers.v1 import founder_controller

router = APIRouter(prefix="/founder", tags=["Founder"])

# Startup
router.post("/startup")(founder_controller.create_startup)
router.get("/startup")(founder_controller.get_my_startup)
router.patch("/startup")(founder_controller.update_startup)

# Campaigns
router.post("/campaigns")(founder_controller.launch_campaign)
router.get("/campaigns")(founder_controller.get_my_campaigns)
router.get("/campaigns/{campaign_id}")(founder_controller.get_my_campaign_detail)
router.put("/campaigns/{campaign_id}")(founder_controller.update_my_campaign)
router.patch("/campaigns/{campaign_id}/close")(founder_controller.close_campaign)
router.get("/campaigns/{campaign_id}/aif-preview")(founder_controller.get_campaign_aif_preview)
router.post("/campaigns/{campaign_id}/aif-allocate")(founder_controller.allocate_campaign_shares)

# Commitments received
router.get("/commitments")(founder_controller.get_my_commitments)

# Outgoing investments made by the founder/startup
router.get("/investments/my-investments")(founder_controller.get_my_outgoing_investments)
