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
router.patch("/campaigns/{campaign_id}/close")(founder_controller.close_campaign)

# Commitments received
router.get("/commitments")(founder_controller.get_my_commitments)
