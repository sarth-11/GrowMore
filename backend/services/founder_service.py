from bson import ObjectId
from config.database import get_db
from models.startup import startup_document, serialize_startup
from datetime import datetime, timezone


def _founder_startup_query(founder_id: str) -> dict:
    """
    Match startups owned by `founder_id` across all historical field names
    (`founder_user_id`, `founder_id`, `user_id`) and BSON formats (`ObjectId`, `str`).
    """
    variants = _id_variants(str(founder_id))
    return {
        "$or": [
            {"founder_user_id": {"$in": variants}},
            {"founder_id": {"$in": variants}},
            {"user_id": {"$in": variants}},
        ]
    }


async def create_startup(founder_id: str, data: dict) -> dict:
    db = get_db()
    if await db.startups.find_one(_founder_startup_query(founder_id)):
        raise ValueError("You already have a registered startup")

    doc = startup_document(founder_id, data)
    result = await db.startups.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_startup(doc)


async def get_startup_by_founder(founder_id: str) -> dict | None:
    db = get_db()
    docs = (
        await db.startups.find(_founder_startup_query(founder_id))
        .sort("created_at", 1)
        .to_list(length=1)
    )
    return serialize_startup(docs[0]) if docs else None


async def get_startup_by_id(startup_id: str) -> dict | None:
    if not ObjectId.is_valid(str(startup_id)):
        return None
    db = get_db()
    doc = await db.startups.find_one({"_id": ObjectId(str(startup_id))})
    return serialize_startup(doc) if doc else None


async def update_startup(founder_id: str, updates: dict) -> dict:
    db = get_db()
    docs = (
        await db.startups.find(_founder_startup_query(founder_id))
        .sort("created_at", 1)
        .to_list(length=1)
    )
    if not docs:
        raise ValueError("Startup not found")

    target_id = docs[0]["_id"]
    updates["updated_at"] = datetime.now(timezone.utc)
    await db.startups.update_one({"_id": target_id}, {"$set": updates})
    updated = await db.startups.find_one({"_id": target_id})
    return serialize_startup(updated)


def _to_iso_string(value: object) -> str:
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value) if value else ""


def _id_variants(raw_id: str) -> list:
    variants: list = [raw_id]
    if ObjectId.is_valid(raw_id):
        variants.append(ObjectId(raw_id))
    return variants


async def get_outgoing_investments_by_user(user_id: str) -> list[dict]:
    """
    Read-only lookup of investments made by the currently authenticated user/startup
    across `investment_commitments` and `commitments`, enriched with target
    `campaign` and `startup` details.
    """
    db = get_db()
    user_variants = _id_variants(user_id)

    investor_ids: list = list(user_variants)
    async for prof in db.investor_profiles.find(
        {"user_id": {"$in": user_variants}}, {"_id": 1}
    ):
        investor_ids.extend(_id_variants(str(prof["_id"])))

    async for st in db.startups.find(
        {
            "$or": [
                {"founder_id": {"$in": user_variants}},
                {"founder_user_id": {"$in": user_variants}},
            ]
        },
        {"_id": 1},
    ):
        investor_ids.extend(_id_variants(str(st["_id"])))

    query = {
        "$or": [
            {"investor_id": {"$in": investor_ids}},
            {"user_id": {"$in": user_variants}},
        ]
    }

    raw_docs: list[dict] = []
    seen_doc_ids: set[str] = set()
    seen_refs: set[str] = set()

    for coll in (db.investment_commitments, db.commitments):
        async for doc in coll.find(query).sort("created_at", -1):
            doc_id = str(doc["_id"])
            ref = str(doc.get("mock_aif_ref") or doc.get("aif_reference") or "").strip()
            if doc_id in seen_doc_ids:
                continue
            if ref and ref in seen_refs:
                continue
            seen_doc_ids.add(doc_id)
            if ref:
                seen_refs.add(ref)
            raw_docs.append(doc)

    if not raw_docs:
        return []

    campaign_lookup_ids: list = []
    for doc in raw_docs:
        cid = doc.get("campaign_id")
        if cid is not None:
            campaign_lookup_ids.extend(_id_variants(str(cid)))

    campaigns_map: dict[str, dict] = {}
    if campaign_lookup_ids:
        async for camp in db.campaigns.find({"_id": {"$in": campaign_lookup_ids}}):
            campaigns_map[str(camp["_id"])] = camp

    startup_lookup_ids: list = []
    for camp in campaigns_map.values():
        sid = camp.get("startup_id")
        if sid is not None:
            startup_lookup_ids.extend(_id_variants(str(sid)))

    startups_map: dict[str, dict] = {}
    if startup_lookup_ids:
        async for st in db.startups.find({"_id": {"$in": startup_lookup_ids}}):
            startups_map[str(st["_id"])] = st

    enriched: list[dict] = []
    for doc in raw_docs:
        cid_str = str(doc.get("campaign_id") or "")
        camp = campaigns_map.get(cid_str)
        startup_doc = (
            startups_map.get(str(camp.get("startup_id") or "")) if camp else None
        )

        campaign_summary = None
        if camp:
            product_name = (
                camp.get("product_name")
                or camp.get("title")
                or camp.get("product_details")
                or "Fundraising Campaign"
            )
            campaign_summary = {
                "_id": str(camp["_id"]),
                "title": camp.get("title") or product_name,
                "product_name": product_name,
                "funding_goal": float(
                    camp.get("funding_goal") or camp.get("target_amount") or 0
                ),
                "status": camp.get("status") or "Unknown",
            }

        startup_summary = None
        if startup_doc:
            startup_summary = {
                "_id": str(startup_doc["_id"]),
                "brand_name": startup_doc.get("brand_name")
                or startup_doc.get("legal_name")
                or "Startup",
                "sector": startup_doc.get("custom_sector")
                or startup_doc.get("sector")
                or "Unlisted",
                "stage": startup_doc.get("stage") or "Early Stage",
            }

        ref_val = doc.get("mock_aif_ref") or doc.get("aif_reference")
        commitment_ts = doc.get("commitment_date") or doc.get("created_at")

        enriched.append(
            {
                "_id": str(doc["_id"]),
                "campaign_id": cid_str,
                "investor_id": str(doc.get("investor_id") or doc.get("user_id") or user_id),
                "amount_committed": float(
                    doc.get("amount_committed") or doc.get("amount") or 0
                ),
                "expected_equity": float(
                    doc.get("equity_expected") or doc.get("equity_allocated") or 0
                ),
                "status": str(doc.get("status") or "Pending_Redirect"),
                "mock_aif_ref": str(ref_val) if ref_val else None,
                "commitment_date": _to_iso_string(commitment_ts),
                "campaign": campaign_summary,
                "startup": startup_summary,
            }
        )

    enriched.sort(key=lambda item: item.get("commitment_date", ""), reverse=True)
    return enriched
