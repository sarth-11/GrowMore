from datetime import datetime, timezone
from decimal import Decimal
from bson import ObjectId

COMMITMENT_STATUSES = [
    "Pending_Redirect",
    "Sent_to_Merchant_Banker",
    "Allocated",
    "Failed",
    "Cancelled",
    "Rejected",
    "pending",
    "validated",
    "sent_to_merchant_banker",
    "failed",
]


def _to_iso(value: object) -> str:
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value) if value else ""


def commitment_document(
    investor_id: str,
    campaign_id: str,
    amount: int | float | Decimal,
    equity_expected: float | Decimal = 0.0,
    *,
    startup_id: str | None = None,
    estimated_shares: int = 0,
    status: str = "Pending_Redirect",
    payment_status: str = "payment_pending",
    eligibility_status: str = "pending_payment",
    mock_aif_ref: str = "",
) -> dict:
    now = datetime.now(timezone.utc)
    resolved_investor = ObjectId(investor_id) if ObjectId.is_valid(str(investor_id)) else investor_id
    resolved_campaign = ObjectId(campaign_id) if ObjectId.is_valid(str(campaign_id)) else campaign_id
    resolved_startup = (
        ObjectId(startup_id)
        if startup_id and ObjectId.is_valid(str(startup_id))
        else startup_id
    )

    doc: dict = {
        "investor_id": resolved_investor,
        "campaign_id": resolved_campaign,
        "amount_committed": int(Decimal(str(amount))),
        "equity_expected": float(equity_expected),
        "estimated_shares": int(estimated_shares),
        "allocated_shares": 0,
        "shares_allocated": 0,
        "equity_allocated": None,
        "aif_reference": mock_aif_ref or None,
        "mock_aif_ref": mock_aif_ref,
        "failure_reason": None,
        "status": status,
        "payment_status": payment_status,
        "eligibility_status": eligibility_status,
        "commitment_date": now,
        "created_at": now,
        "updated_at": now,
    }
    if resolved_startup is not None:
        doc["startup_id"] = resolved_startup
    return doc


def serialize_commitment(
    doc: dict,
    campaign: dict | None = None,
    investor_name: str | None = None,
) -> dict:
    ref = doc.get("mock_aif_ref") or doc.get("aif_reference") or ""
    raw_status = str(doc.get("status") or "Pending_Redirect")

    payment_status = doc.get("payment_status")
    if not payment_status:
        norm = raw_status.lower()
        if norm in ("sent_to_merchant_banker", "approved", "validated", "recorded", "allocated"):
            payment_status = "payment_successful"
        elif norm in ("failed", "cancelled", "rejected"):
            payment_status = "payment_failed"
        else:
            payment_status = "payment_pending"

    eligibility_status = doc.get("eligibility_status")
    if not eligibility_status:
        norm = raw_status.lower()
        if norm == "allocated":
            eligibility_status = "allocated"
        elif norm in ("sent_to_merchant_banker", "approved", "validated", "recorded"):
            eligibility_status = "eligible_for_allocation"
        elif norm in ("failed", "cancelled", "rejected"):
            eligibility_status = "ineligible"
        else:
            eligibility_status = "pending_payment"

    resolved_shares = int(
        doc.get("allocated_shares")
        if doc.get("allocated_shares") is not None
        else (doc.get("shares_allocated") or 0)
    )
    if resolved_shares == 0 and doc.get("shares_allocated"):
        resolved_shares = int(doc.get("shares_allocated") or 0)

    result = {
        "_id": str(doc["_id"]),
        "investor_id": str(doc.get("investor_id", "")),
        "campaign_id": str(doc.get("campaign_id", "")),
        "startup_id": str(doc.get("startup_id", "")) if doc.get("startup_id") else None,
        "amount_committed": doc.get("amount_committed", 0),
        "equity_expected": doc.get("equity_expected", 0.0),
        "equity_allocated": doc.get("equity_allocated"),
        "estimated_shares": doc.get("estimated_shares", 0),
        "allocated_shares": resolved_shares,
        "shares_allocated": resolved_shares,
        "aif_reference": ref or None,
        "mock_aif_ref": ref,
        "status": raw_status,
        "payment_status": payment_status,
        "eligibility_status": eligibility_status,
        "allocation_id": str(doc["allocation_id"]) if doc.get("allocation_id") else None,
        "allocated_at": _to_iso(doc.get("allocated_at")) or None,
        "commitment_date": _to_iso(doc.get("commitment_date") or doc.get("created_at")),
        "created_at": _to_iso(doc.get("created_at") or doc.get("commitment_date")),
        "updated_at": _to_iso(doc.get("updated_at") or doc.get("created_at")),
    }

    if investor_name:
        result["investor_name"] = investor_name
    if campaign:
        result["campaign"] = campaign

    return result
