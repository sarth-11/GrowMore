"""
Mock AIF (Alternative Investment Fund) service.

Flow: validated commitment → check eligibility → calculate equity allocation
      → generate aif_reference → update commitment to sent_to_merchant_banker
      → return reference to caller.
"""

import uuid
from bson import ObjectId
from datetime import datetime, timezone
from config.database import get_db
from models.commitment import commitment_document, serialize_commitment
from models.campaign import serialize_campaign


def _generate_aif_reference() -> str:
    uid = uuid.uuid4().hex[:10].upper()
    return f"AIF-GM-{uid}"


def _calculate_equity(amount: float, target_amount: float, equity_offered: float) -> float:
    """Indicative equity = (amount / target_amount) * equity_offered"""
    if target_amount <= 0:
        return 0.0
    return round((amount / target_amount) * equity_offered, 6)


async def process_commitment(investor_id: str, campaign_id: str, amount: float) -> dict:
    db = get_db()

    # --- guard: campaign must be live
    campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not campaign:
        raise ValueError("Campaign not found")
    if campaign["status"] != "live":
        raise ValueError("Campaign is not accepting commitments")

    # --- guard: minimum investment
    min_inv = campaign.get("min_investment", 10000)
    if amount < min_inv:
        raise ValueError(f"Minimum investment is ₹{min_inv:,.0f}")

    # --- guard: no duplicate pending commitment from same investor
    duplicate = await db.commitments.find_one(
        {
            "investor_id": investor_id,
            "campaign_id": campaign_id,
            "status": {"$in": ["pending", "validated", "sent_to_merchant_banker"]},
        }
    )
    if duplicate:
        raise ValueError("You have already committed to this campaign")

    # 1. Create commitment record
    doc = commitment_document(investor_id, campaign_id, amount)
    result = await db.commitments.insert_one(doc)
    commitment_id = result.inserted_id

    # 2. Validate (checks pass above, so mark validated immediately)
    equity_allocated = _calculate_equity(
        amount, campaign["target_amount"], campaign["equity_offered"]
    )
    aif_reference = _generate_aif_reference()

    # 3. Update commitment → sent_to_merchant_banker
    now = datetime.now(timezone.utc)
    await db.commitments.update_one(
        {"_id": commitment_id},
        {
            "$set": {
                "status": "sent_to_merchant_banker",
                "equity_allocated": equity_allocated,
                "aif_reference": aif_reference,
                "updated_at": now,
            }
        },
    )

    # 4. Update campaign raised_amount
    await db.campaigns.update_one(
        {"_id": ObjectId(campaign_id)},
        {
            "$inc": {"raised_amount": amount},
            "$set": {"updated_at": now},
        },
    )

    # 5. Auto-close if fully funded
    updated_campaign = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if updated_campaign and updated_campaign["raised_amount"] >= updated_campaign["target_amount"]:
        await db.campaigns.update_one(
            {"_id": ObjectId(campaign_id)},
            {"$set": {"status": "funded", "updated_at": now}},
        )

    # Fetch final commitment for response
    final = await db.commitments.find_one({"_id": commitment_id})
    return {
        **serialize_commitment(final, serialize_campaign(updated_campaign)),
        "aif_reference": aif_reference,
        "equity_allocated": equity_allocated,
    }


async def get_commitment_status(commitment_id: str, investor_id: str) -> dict | None:
    db = get_db()
    doc = await db.commitments.find_one(
        {"_id": ObjectId(commitment_id), "investor_id": investor_id}
    )
    if not doc:
        return None
    campaign = await db.campaigns.find_one({"_id": ObjectId(doc["campaign_id"])})
    return serialize_commitment(doc, serialize_campaign(campaign) if campaign else None)
