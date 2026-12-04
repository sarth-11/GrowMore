from bson import ObjectId
from config.database import get_db
from models.campaign import campaign_document, serialize_campaign
from models.startup import serialize_startup
from datetime import datetime, timezone


async def launch_campaign(founder_id: str, startup_id: str, data: dict) -> dict:
    db = get_db()

    live = await db.campaigns.find_one(
        {"founder_id": founder_id, "status": "live"}
    )
    if live:
        raise ValueError("You already have a live campaign. Close it before launching a new one.")

    doc = campaign_document(startup_id, founder_id, data)
    result = await db.campaigns.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_campaign(doc)


async def get_live_campaigns() -> list[dict]:
    db = get_db()
    campaigns = []
    async for c in db.campaigns.find({"status": "live"}).sort("created_at", -1):
        startup = await db.startups.find_one({"_id": ObjectId(c["startup_id"])})
        startup_data = serialize_startup(startup) if startup else None
        campaigns.append(serialize_campaign(c, startup_data))
    return campaigns


async def get_campaign_by_id(campaign_id: str) -> dict | None:
    db = get_db()
    c = await db.campaigns.find_one({"_id": ObjectId(campaign_id)})
    if not c:
        return None
    startup = await db.startups.find_one({"_id": ObjectId(c["startup_id"])})
    startup_data = serialize_startup(startup) if startup else None
    return serialize_campaign(c, startup_data)


async def get_founder_campaigns(founder_id: str) -> list[dict]:
    db = get_db()
    campaigns = []
    async for c in db.campaigns.find({"founder_id": founder_id}).sort("created_at", -1):
        campaigns.append(serialize_campaign(c))
    return campaigns


async def close_campaign(campaign_id: str, founder_id: str) -> dict:
    db = get_db()
    c = await db.campaigns.find_one(
        {"_id": ObjectId(campaign_id), "founder_id": founder_id}
    )
    if not c:
        raise ValueError("Campaign not found")
    if c["status"] != "live":
        raise ValueError("Only live campaigns can be closed")

    await db.campaigns.update_one(
        {"_id": ObjectId(campaign_id)},
        {"$set": {"status": "closed", "updated_at": datetime.now(timezone.utc)}},
    )
    c["status"] = "closed"
    return serialize_campaign(c)


async def get_commitments_for_founder(founder_id: str) -> list[dict]:
    db = get_db()
    campaigns = await db.campaigns.find({"founder_id": founder_id}).to_list(None)
    campaign_ids = [c["_id"] for c in campaigns]

    commitments = []
    async for commitment in db.commitments.find(
        {"campaign_id": {"$in": [str(c_id) for c_id in campaign_ids]}}
    ):
        commitments.append({
            "_id": str(commitment["_id"]),
            "investor_id": str(commitment["investor_id"]),
            "campaign_id": str(commitment["campaign_id"]),
            "amount_committed": commitment["amount_committed"],
            "equity_allocated": commitment.get("equity_allocated", 0),
            "aif_reference": commitment.get("aif_reference"),
            "status": commitment["status"],
            "created_at": commitment["created_at"].isoformat(),
        })
    return commitments
