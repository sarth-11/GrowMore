from datetime import datetime, timezone
from bson import ObjectId

COMMITMENT_STATUSES = [
    "pending",
    "validated",
    "failed",
]


def commitment_document(
    investor_id: str,
    campaign_id: str,
    amount: int,
    equity_expected: float,
) -> dict:
    now = datetime.now(timezone.utc)

    return {
        "investor_id": ObjectId(investor_id),
        "campaign_id": ObjectId(campaign_id),
        "amount_committed": amount,
        "equity_expected": equity_expected,
        "aif_reference": None,
        "failure_reason": None,
        "status": "pending",
        "commitment_date": now,
        "created_at": now,
        "updated_at": now,
    }


def serialize_commitment(
    doc: dict,
    campaign: dict | None = None,
) -> dict:
    result = {
        "_id": str(doc["_id"]),
        "investor_id": str(doc["investor_id"]),
        "campaign_id": str(doc["campaign_id"]),
        "amount_committed": doc["amount_committed"],
        "equity_expected": doc.get("equity_expected", 0.0),
        "aif_reference": doc.get("aif_reference"),
        "status": doc["status"],
        "commitment_date": doc["commitment_date"].isoformat(),
        "created_at": doc["created_at"].isoformat(),
        "updated_at": doc["updated_at"].isoformat(),
    }

    if campaign:
        result["campaign"] = campaign

    return result