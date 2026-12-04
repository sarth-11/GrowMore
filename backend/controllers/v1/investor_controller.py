from fastapi import Depends
from validators.investor_validators import InvestorProfileRequest, CommitmentRequest
from middleware.auth_middleware import require_investor
from services import investor_service, aif_service
from utils.response import success, error


async def create_or_update_profile(
    body: InvestorProfileRequest,
    current_user=Depends(require_investor),
):
    try:
        profile = await investor_service.create_or_update_profile(
            str(current_user["_id"]), body.model_dump()
        )
        return success(profile, "Profile saved")
    except ValueError as e:
        return error(str(e))


async def get_my_profile(current_user=Depends(require_investor)):
    profile = await investor_service.get_profile(str(current_user["_id"]))
    if not profile:
        return error("Profile not found", 404)
    return success(profile)


async def commit_to_campaign(
    body: CommitmentRequest,
    current_user=Depends(require_investor),
):
    try:
        has_profile = await investor_service.has_completed_profile(
            str(current_user["_id"])
        )
        if not has_profile:
            return error("Complete your investor profile before committing", 400)

        result = await aif_service.process_commitment(
            str(current_user["_id"]), body.campaign_id, body.amount
        )
        return success(result, "Commitment processed successfully", 201)
    except ValueError as e:
        return error(str(e))


async def get_portfolio(current_user=Depends(require_investor)):
    portfolio = await investor_service.get_portfolio(str(current_user["_id"]))
    return success(portfolio)


async def get_commitment_status(
    commitment_id: str,
    current_user=Depends(require_investor),
):
    result = await aif_service.get_commitment_status(
        commitment_id, str(current_user["_id"])
    )
    if not result:
        return error("Commitment not found", 404)
    return success(result)
