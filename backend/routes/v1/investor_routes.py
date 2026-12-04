from fastapi import APIRouter
from controllers.v1 import investor_controller

router = APIRouter(prefix="/investor", tags=["Investor"])

# Profile
router.post("/profile")(investor_controller.create_or_update_profile)
router.get("/profile")(investor_controller.get_my_profile)

# Commitments
router.post("/commit")(investor_controller.commit_to_campaign)
router.get("/portfolio")(investor_controller.get_portfolio)
router.get("/commitments/{commitment_id}")(investor_controller.get_commitment_status)
