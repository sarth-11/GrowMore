from fastapi import APIRouter
from controllers.v1 import auth_controller

router = APIRouter(prefix="/auth", tags=["Auth"])

# General Registration (Backwards-compatible)
router.post("/register")(auth_controller.register)

# Dedicated Role & Entity Registration Routes
router.post("/register/investor/individual")(auth_controller.register_investor_individual)
router.get("/register/investor/individual/{registration_id}/status")(
    auth_controller.get_individual_investor_onboarding_status
)
router.post("/register/investor/individual/{registration_id}/submit")(
    auth_controller.submit_individual_investor_application
)
router.post("/register/investor/startup")(auth_controller.register_investor_startup)
router.post("/register/startup")(auth_controller.register_startup)

# Authentication & Session
router.post("/login")(auth_controller.login)
router.post("/logout")(auth_controller.logout)

# Email & OTP Verification
router.post("/verify-email")(auth_controller.verify_email)
router.post("/resend-otp")(auth_controller.resend_otp)

# Current User Profile
router.get("/me")(auth_controller.me)

# OAuth Routes (Google, LinkedIn, GitHub)
router.get("/oauth/google/callback")(auth_controller.oauth_redirect)
router.get("/oauth/linkedin/callback")(auth_controller.oauth_callback)
