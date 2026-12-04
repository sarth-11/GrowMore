from bson import ObjectId
from config.database import get_db
from models.startup import startup_document, serialize_startup
from datetime import datetime, timezone


async def create_startup(founder_id: str, data: dict) -> dict:
    db = get_db()
    if await db.startups.find_one({"founder_id": founder_id}):
        raise ValueError("You already have a registered startup")

    doc = startup_document(founder_id, data)
    result = await db.startups.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_startup(doc)


async def get_startup_by_founder(founder_id: str) -> dict | None:
    db = get_db()
    doc = await db.startups.find_one({"founder_id": founder_id})
    return serialize_startup(doc) if doc else None


async def get_startup_by_id(startup_id: str) -> dict | None:
    db = get_db()
    doc = await db.startups.find_one({"_id": ObjectId(startup_id)})
    return serialize_startup(doc) if doc else None


async def update_startup(founder_id: str, updates: dict) -> dict:
    db = get_db()
    startup = await db.startups.find_one({"founder_id": founder_id})
    if not startup:
        raise ValueError("Startup not found")

    updates["updated_at"] = datetime.now(timezone.utc)
    await db.startups.update_one(
        {"founder_id": founder_id}, {"$set": updates}
    )
    updated = await db.startups.find_one({"founder_id": founder_id})
    return serialize_startup(updated)
