from typing import Literal, Optional
from fastapi import Depends
from pydantic import BaseModel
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


async def get_startup_holdings(current_user=Depends(require_investor)):
    holdings = await investor_service.get_startup_holdings(str(current_user["_id"]))
    return success(holdings)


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


class SimulatePaymentRequest(BaseModel):
    outcome: Literal["success", "fail", "cancel"]
    reason: Optional[str] = None


async def confirm_commitment_payment(
    commitment_id: str,
    current_user=Depends(require_investor),
):
    try:
        result = await aif_service.simulate_commitment_payment(
            commitment_id, str(current_user["_id"]), outcome="success"
        )
        return success(result, "Simulated payment confirmed and marked eligible for allocation")
    except ValueError as e:
        msg = str(e)
        status_code = 404 if "not found" in msg.lower() else 400
        return error(msg, status_code)


async def simulate_commitment_payment(
    commitment_id: str,
    body: SimulatePaymentRequest,
    current_user=Depends(require_investor),
):
    try:
        result = await aif_service.simulate_commitment_payment(
            commitment_id,
            str(current_user["_id"]),
            outcome=body.outcome,
            reason=body.reason,
        )
        return success(result, f"Simulated payment processed with outcome: {body.outcome}")
    except ValueError as e:
        msg = str(e)
        status_code = 404 if "not found" in msg.lower() else 400
        return error(msg, status_code)
