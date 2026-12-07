from datetime import datetime, timezone
from bson import ObjectId
from config.database import get_db
from models.investor_profile import investor_profile_document, serialize_investor_profile
from models.commitment import serialize_commitment
from models.campaign import serialize_campaign
from models.startup import serialize_startup


def _id_variants(raw_id: str) -> list:
    variants: list = [str(raw_id)]
    if ObjectId.is_valid(str(raw_id)):
        variants.append(ObjectId(str(raw_id)))
    return variants


def _user_id_filter(user_id: str) -> dict:
    return {"user_id": {"$in": _id_variants(user_id)}}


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
    if legacy_doc:
        return True
    user_doc = await db.users.find_one(
        {"_id": {"$in": _id_variants(user_id)}, "kyc_status": "approved"}
    )
    return user_doc is not None


async def get_investor_lookup_ids(user_id: str) -> list:
    """Resolve user ID variants plus linked `investor_profiles` and `investors` IDs."""
    db = get_db()
    variants = list(_id_variants(user_id))
    for coll in (db.investor_profiles, db.investors):
        async for doc in coll.find(_user_id_filter(user_id), {"_id": 1}):
            variants.extend(_id_variants(str(doc["_id"])))
    return variants


async def _reconcile_commitment_allocation(db, coll, commitment: dict) -> dict:
    """
    Keep commitment allocation fields in sync with `mock_aif` and `allocations`
    if shares were allocated in either linked collection.
    """
    curr_status = str(commitment.get("status") or "").strip().lower()
    curr_shares = int(
        commitment.get("allocated_shares")
        if commitment.get("allocated_shares") is not None
        else (commitment.get("shares_allocated") or 0)
    )
    if curr_status == "allocated" and curr_shares > 0:
        if commitment.get("allocated_shares") is None:
            commitment["allocated_shares"] = curr_shares
        return commitment

    cid_str = str(commitment["_id"])
    cid_variants = _id_variants(cid_str)
    matched_shares = curr_shares
    matched_equity = commitment.get("equity_allocated")
    matched_amount = commitment.get("allocated_amount")
    matched_alloc_date = commitment.get("allocated_at")
    matched_alloc_id = commitment.get("allocation_id")
    matched_ref = commitment.get("mock_aif_ref") or commitment.get("aif_reference")
    is_allocated = curr_status == "allocated"

    mock_doc = await db.mock_aif.find_one({"commitment_id": {"$in": cid_variants}})
    if mock_doc:
        mock_status = str(mock_doc.get("status") or "").strip().lower()
        mock_shares = int(
            mock_doc.get("allocated_shares")
            if mock_doc.get("allocated_shares") is not None
            else (mock_doc.get("shares_allocated") or 0)
        )
        if mock_status == "allocated" or mock_shares > 0:
            is_allocated = True
            matched_shares = max(matched_shares, mock_shares)
            if mock_doc.get("equity_allocated") is not None:
                matched_equity = float(mock_doc["equity_allocated"])
            if mock_doc.get("allocation_date") is not None:
                matched_alloc_date = mock_doc["allocation_date"]
            if mock_doc.get("aif_reference"):
                matched_ref = mock_doc["aif_reference"]

    if not is_allocated or matched_shares == 0:
        camp_variants = _id_variants(str(commitment.get("campaign_id", "")))
        alloc_doc = await db.allocations.find_one({"campaign_id": {"$in": camp_variants}})
        if alloc_doc and isinstance(alloc_doc.get("allocations"), list):
            for row in alloc_doc["allocations"]:
                if str(row.get("commitment_id", "")) == cid_str:
                    row_shares = int(row.get("allocated_shares") or row.get("shares") or 0)
                    if row_shares > 0 or str(alloc_doc.get("status", "")).lower() == "allocated":
                        is_allocated = True
                        matched_shares = max(matched_shares, row_shares)
                        if row.get("equity_pct") is not None:
                            matched_equity = float(row["equity_pct"])
                        if row.get("allocated_amount") is not None:
                            matched_amount = float(row["allocated_amount"])
                        matched_alloc_id = alloc_doc.get("_id")
                        matched_alloc_date = alloc_doc.get("created_at")
                        if row.get("mock_aif_ref"):
                            matched_ref = row["mock_aif_ref"]
                        break

    if is_allocated and (
        curr_status != "allocated" or matched_shares != curr_shares or commitment.get("allocated_shares") is None
    ):
        now = datetime.now(timezone.utc)
        sync_fields: dict = {
            "status": "Allocated",
            "eligibility_status": "Allocated",
            "allocated_shares": matched_shares,
            "shares_allocated": matched_shares,
            "updated_at": commitment.get("updated_at") or matched_alloc_date or now,
        }
        if matched_equity is not None:
            sync_fields["equity_allocated"] = matched_equity
            sync_fields["equity_expected"] = matched_equity
        if matched_amount is not None:
            sync_fields["allocated_amount"] = matched_amount
        if matched_alloc_id is not None:
            sync_fields["allocation_id"] = matched_alloc_id
        if matched_alloc_date is not None:
            sync_fields["allocated_at"] = matched_alloc_date
        if matched_ref:
            sync_fields["mock_aif_ref"] = matched_ref
            sync_fields["aif_reference"] = matched_ref
        await coll.update_one({"_id": commitment["_id"]}, {"$set": sync_fields})
        commitment.update(sync_fields)

    return commitment


async def get_portfolio(user_id: str) -> list[dict]:
    db = get_db()
    lookup_ids = await get_investor_lookup_ids(user_id)
    portfolio: list[dict] = []
    seen_ids: set[str] = set()

    for coll in (db.investment_commitments, db.commitments):
        async for commitment in coll.find(
            {"investor_id": {"$in": lookup_ids}}
        ).sort("updated_at", -1):
            cid_str = str(commitment["_id"])
            if cid_str in seen_ids:
                continue
            seen_ids.add(cid_str)

            commitment = await _reconcile_commitment_allocation(db, coll, commitment)

            camp_variants = _id_variants(str(commitment.get("campaign_id", "")))
            campaign = await db.campaigns.find_one({"_id": {"$in": camp_variants}})
            startup_data = None
            if campaign and campaign.get("startup_id"):
                st = await db.startups.find_one(
                    {"_id": {"$in": _id_variants(str(campaign["startup_id"]))}}
                )
                startup_data = serialize_startup(st) if st else None

            campaign_data = serialize_campaign(campaign, startup_data) if campaign else None
            portfolio.append(serialize_commitment(commitment, campaign_data))

    portfolio.sort(
        key=lambda item: (
            item.get("updated_at")
            or item.get("allocated_at")
            or item.get("commitment_date")
            or item.get("created_at")
            or ""
        ),
        reverse=True,
    )
    return portfolio


async def get_startup_holdings(user_id: str) -> list[dict]:
    """
    Aggregate an investor's commitments per startup/campaign, sorting each group's
    commitments by `updated_at` descending before choosing `latest_status` and
    summing `allocated_shares` accurately.
    """
    portfolio = await get_portfolio(user_id)
    grouped: dict[str, dict] = {}

    for item in portfolio:
        campaign = item.get("campaign") or {}
        startup = campaign.get("startup") or {}
        campaign_id = str(item.get("campaign_id") or "")
        startup_id = str(
            item.get("startup_id")
            or campaign.get("startup_id")
            or startup.get("_id")
            or campaign_id
        )
        group_key = f"{startup_id}:{campaign_id}" if campaign_id else startup_id

        name = (
            startup.get("brand_name")
            or startup.get("legal_name")
            or campaign.get("company_name")
            or campaign.get("title")
            or (f"Campaign #{campaign_id[-6:]}" if campaign_id else "Startup")
        )
        sector = startup.get("sector") or startup.get("custom_sector") or "Startup"
        shares = int(
            item.get("allocated_shares")
            if item.get("allocated_shares") is not None
            else (item.get("shares_allocated") or 0)
        )
        committed = float(item.get("amount_committed") or 0)
        equity = float(
            item.get("equity_allocated")
            if item.get("equity_allocated") is not None
            else (item.get("equity_expected") or 0)
        )
        recency_key = str(
            item.get("updated_at")
            or item.get("allocated_at")
            or item.get("commitment_date")
            or item.get("created_at")
            or ""
        )
        raw_status = str(item.get("status") or "Pending_Redirect")

        bucket = grouped.get(group_key)
        if not bucket:
            grouped[group_key] = {
                "startup_id": startup_id,
                "campaign_id": campaign_id,
                "startup_name": name,
                "name": name,
                "sector": sector,
                "total_committed": committed,
                "allocated_shares": shares,
                "total_allocated_shares": shares,
                "equity_share": equity,
                "entries": 1,
                "latest_status": raw_status,
                "updated_at": recency_key,
                "_items": [(recency_key, raw_status)],
            }
        else:
            bucket["total_committed"] += committed
            bucket["allocated_shares"] += shares
            bucket["total_allocated_shares"] += shares
            bucket["equity_share"] += equity
            bucket["entries"] += 1
            bucket["_items"].append((recency_key, raw_status))

    holdings: list[dict] = []
    for bucket in grouped.values():
        # Sort descending by updated_at / recency so the most recent commitment status wins
        items_sorted = sorted(bucket.pop("_items"), key=lambda pair: pair[0], reverse=True)
        latest_ts, latest_status = items_sorted[0]
        if any(str(st).strip().lower() == "allocated" for _, st in items_sorted):
            latest_status = "Allocated"
        bucket["latest_status"] = latest_status
        bucket["updated_at"] = latest_ts
        holdings.append(bucket)

    holdings.sort(key=lambda h: h["total_committed"], reverse=True)
    return holdings
