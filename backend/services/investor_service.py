from bson import ObjectId
from config.database import get_db
from models.investor_profile import investor_profile_document, serialize_investor_profile
from models.commitment import serialize_commitment
from models.campaign import serialize_campaign
from datetime import datetime, timezone


def _user_id_filter(user_id: str) -> dict:
    if ObjectId.is_valid(user_id):
        return {"user_id": {"$in": [user_id, ObjectId(user_id)]}}
    return {"user_id": user_id}


async def create_or_update_profile(user_id: str, data: dict) -> dict:
    db = get_db()
    user_filter = _user_id_filter(user_id)
    existing = await db.investor_profiles.find_one(user_filter)

    if existing:
        data["updated_at"] = datetime.now(timezone.utc)
        await db.investor_profiles.update_one(
            user_filter, {"$set": data}
        )
        updated = await db.investor_profiles.find_one(user_filter)
        return serialize_investor_profile(updated)

    doc = investor_profile_document(user_id, data)
    result = await db.investor_profiles.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_investor_profile(doc)


async def get_profile(user_id: str) -> dict | None:
    db = get_db()
    doc = await db.investor_profiles.find_one(_user_id_filter(user_id))
    return serialize_investor_profile(doc) if doc else None


async def has_completed_profile(user_id: str) -> bool:
    db = get_db()
    doc = await db.investor_profiles.find_one(
        {**_user_id_filter(user_id), "verification_status": "Approved"}
    )
    if doc:
        return True
    legacy_doc = await db.investor_profiles.find_one(
        {**_user_id_filter(user_id), "completed": True}
    )
    return legacy_doc is not None


async def get_portfolio(user_id: str) -> list[dict]:
    db = get_db()
    portfolio = []
    async for commitment in db.commitments.find(
        {"investor_id": user_id}
    ).sort("created_at", -1):
        campaign = await db.campaigns.find_one(
            {"_id": ObjectId(commitment["campaign_id"])}
        )
        campaign_data = serialize_campaign(campaign) if campaign else None
        portfolio.append(serialize_commitment(commitment, campaign_data))
    return portfolio
