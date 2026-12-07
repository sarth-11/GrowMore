import uuid
from datetime import datetime, timezone
from bson import ObjectId

from config.database import get_db
from models.campaign import campaign_document, derive_valuations, serialize_campaign
from models.startup import serialize_startup
from decimal import Decimal


def _id_variants(raw_id: object) -> list:
    s = str(raw_id or "")
    variants: list = [s]
    if ObjectId.is_valid(s):
        variants.append(ObjectId(s))
    return variants


async def _find_startup_doc(db, startup_id: object) -> dict | None:
    if not startup_id:
        return None
    return await db.startups.find_one({"_id": {"$in": _id_variants(startup_id)}})


def _startup_belongs_to_founder(startup_doc: dict, founder_id: str) -> bool:
    founder_str = str(founder_id)
    owner_candidates = [
        startup_doc.get("founder_user_id"),
        startup_doc.get("founder_id"),
        startup_doc.get("user_id"),
    ]
    return any(str(candidate) == founder_str for candidate in owner_candidates if candidate is not None)


async def launch_campaign(founder_id: str, startup_id: str, data: dict) -> dict:
    db = get_db()

    startup_doc = await _find_startup_doc(db, startup_id)
    if not startup_doc:
        raise ValueError("Register your startup before launching a campaign")
    if not _startup_belongs_to_founder(startup_doc, founder_id):
        raise ValueError("You are not authorized to launch a campaign for this startup")

    # Never trust independently supplied company names; use registered startup record
    sanitized_data = {
        k: v for k, v in data.items() if k not in ("company_name", "startup_name", "brand_name")
    }
    authoritative_name = startup_doc.get("brand_name") or startup_doc.get("legal_name") or ""

    doc = campaign_document(
        str(startup_doc["_id"]),
        founder_id,
        sanitized_data,
        startup_name=authoritative_name,
    )
    result = await db.campaigns.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_campaign(doc, serialize_startup(startup_doc))


async def get_live_campaigns() -> list[dict]:
    db = get_db()
    campaigns = []
    async for c in db.campaigns.find(
        {"status": {"$in": ["live", "Live", "active", "Active"]}}
    ).sort("created_at", -1):
        startup = await _find_startup_doc(db, c.get("startup_id"))
        startup_data = serialize_startup(startup) if startup else None
        campaigns.append(serialize_campaign(c, startup_data))
    return campaigns


async def get_campaign_by_id(campaign_id: str) -> dict | None:
    if not ObjectId.is_valid(str(campaign_id)):
        return None
    db = get_db()
    c = await db.campaigns.find_one({"_id": ObjectId(str(campaign_id))})
    if not c:
        return None
    startup = await _find_startup_doc(db, c.get("startup_id"))
    startup_data = serialize_startup(startup) if startup else None
    return serialize_campaign(c, startup_data)


async def get_founder_campaigns(founder_id: str) -> list[dict]:
    db = get_db()
    founder_variants = _id_variants(founder_id)

    startup_docs = await db.startups.find(
        {
            "$or": [
                {"founder_user_id": {"$in": founder_variants}},
                {"founder_id": {"$in": founder_variants}},
                {"user_id": {"$in": founder_variants}},
            ]
        }
    ).to_list(None)
    startups_map = {str(s["_id"]): serialize_startup(s) for s in startup_docs}

    startup_id_variants: list = []
    for s in startup_docs:
        startup_id_variants.extend(_id_variants(s["_id"]))

    query_filters: list[dict] = [
        {"founder_id": {"$in": founder_variants}},
        {"created_by_user_id": {"$in": founder_variants}},
    ]
    if startup_id_variants:
        query_filters.append({"startup_id": {"$in": startup_id_variants}})

    campaigns = []
    async for c in db.campaigns.find({"$or": query_filters}).sort("created_at", -1):
        sid = str(c.get("startup_id") or "")
        startup_data = startups_map.get(sid)
        if not startup_data and sid:
            fallback_s = await _find_startup_doc(db, sid)
            startup_data = serialize_startup(fallback_s) if fallback_s else None
        campaigns.append(serialize_campaign(c, startup_data))
    return campaigns


async def close_campaign(campaign_id: str, founder_id: str) -> dict:
    if not ObjectId.is_valid(str(campaign_id)):
        raise ValueError("Campaign not found")
    db = get_db()

    c = await db.campaigns.find_one({"_id": ObjectId(str(campaign_id))})
    if not c:
        raise ValueError("Campaign not found")

    startup = await _find_startup_doc(db, c.get("startup_id"))
    f_str = str(founder_id)
    owns_campaign = (
        str(c.get("founder_id") or "") == f_str
        or str(c.get("created_by_user_id") or "") == f_str
        or (startup is not None and _startup_belongs_to_founder(startup, founder_id))
    )
    if not owns_campaign:
        raise ValueError("You are not authorized to close this campaign")

    if str(c.get("status", "")).lower() not in ("live", "active"):
        raise ValueError("Only live campaigns can be closed")

    now = datetime.now(timezone.utc)
    await db.campaigns.update_one(
        {"_id": ObjectId(str(campaign_id))},
        {
            "$set": {
                "status": "closed",
                "allocation_status": "allocation_pending",
                "updated_at": now,
            }
        },
    )
    c["status"] = "closed"
    c["allocation_status"] = "allocation_pending"
    c["updated_at"] = now
    return serialize_campaign(c, serialize_startup(startup) if startup else None)


READ_ONLY_CAMPAIGN_STATUSES = {
    "closed",
    "allocation_pending",
    "allocated",
    "funded",
    "cancelled",
}

PRESENTATION_CAMPAIGN_FIELDS = {
    "title",
    "description",
    "company_description",
    "product_name",
    "product_details",
    "problem_statement",
    "proposed_solution",
    "business_model",
    "target_audience",
    "market_opportunity",
    "competitive_advantage",
    "use_of_funds",
    "pitch_deck_url",
    "company_presentation_url",
}


async def get_founder_campaign_by_id(campaign_id: str, founder_id: str) -> dict:
    if not ObjectId.is_valid(str(campaign_id)):
        raise ValueError("Campaign not found")
    db = get_db()
    c = await db.campaigns.find_one({"_id": ObjectId(str(campaign_id))})
    if not c:
        raise ValueError("Campaign not found")

    startup = await _find_startup_doc(db, c.get("startup_id"))
    f_str = str(founder_id)
    owns_campaign = (
        str(c.get("founder_id") or "") == f_str
        or str(c.get("created_by_user_id") or "") == f_str
        or (startup is not None and _startup_belongs_to_founder(startup, founder_id))
    )
    if not owns_campaign:
        raise ValueError("You are not authorized to view this campaign")

    return serialize_campaign(c, serialize_startup(startup) if startup else None)


def _normalize_critical_payload(data: dict) -> dict:
    out: dict = {}
    if data.get("target_amount") is not None or data.get("funding_goal") is not None:
        out["funding_goal"] = float(
            data["target_amount"] if data.get("target_amount") is not None else data["funding_goal"]
        )
    if data.get("equity_offered") is not None:
        out["equity_offered"] = float(data["equity_offered"])
    if data.get("pre_money_valuation") is not None:
        out["pre_money_valuation"] = float(data["pre_money_valuation"])
    if data.get("min_investment") is not None or data.get("minimum_investment") is not None:
        out["minimum_investment"] = float(
            data["min_investment"] if data.get("min_investment") is not None else data["minimum_investment"]
        )
    if data.get("max_investment") is not None or data.get("maximum_investment") is not None:
        out["maximum_investment"] = float(
            data["max_investment"] if data.get("max_investment") is not None else data["maximum_investment"]
        )
    if data.get("existing_shares") is not None:
        out["existing_shares"] = int(data["existing_shares"])
    deadline_val = data.get("deadline") or data.get("end_date")
    if deadline_val is not None:
        if isinstance(deadline_val, datetime) and deadline_val.tzinfo is None:
            deadline_val = deadline_val.replace(tzinfo=timezone.utc)
        out["end_date"] = deadline_val
    return out


async def update_founder_campaign(
    campaign_id: str,
    founder_id: str,
    data: dict,
) -> dict:
    """
    Update a founder's campaign with status-based permissions:
      - Closed / Allocation Pending / Allocated / Cancelled -> Read-only (rejected)
      - Draft or Pending Review -> Apply all permitted updates directly (reset rejected/corrections -> pending_review)
      - Active (approved) -> Apply non-critical updates directly; store critical financial changes in `pending_revision` for admin re-review without altering live financial terms.
    """
    if not ObjectId.is_valid(str(campaign_id)):
        raise ValueError("Campaign not found")
    db = get_db()
    c = await db.campaigns.find_one({"_id": ObjectId(str(campaign_id))})
    if not c:
        raise ValueError("Campaign not found")

    startup = await _find_startup_doc(db, c.get("startup_id"))
    f_str = str(founder_id)
    owns_campaign = (
        str(c.get("founder_id") or "") == f_str
        or str(c.get("created_by_user_id") or "") == f_str
        or (startup is not None and _startup_belongs_to_founder(startup, founder_id))
    )
    if not owns_campaign:
        raise ValueError("You are not authorized to edit this campaign")

    camp_status = str(c.get("status") or "draft").strip().lower()
    if camp_status in READ_ONLY_CAMPAIGN_STATUSES or str(c.get("allocation_status", "")).lower() == "allocated":
        raise ValueError("Closed, allocation-pending, or allocated campaigns are read-only and cannot be edited")

    verif_status = str(c.get("verification_status") or "pending_review").strip().lower()
    now = datetime.now(timezone.utc)

    # Extract presentation updates
    presentation_updates: dict = {}
    for field in PRESENTATION_CAMPAIGN_FIELDS:
        if field in data and data[field] is not None:
            presentation_updates[field] = data[field]
            if field == "title":
                presentation_updates["product_name"] = data[field]
            elif field == "description":
                presentation_updates["pitch_story"] = data[field]

    # Extract & validate financial consistency across merged terms
    critical_updates = _normalize_critical_payload(data)
    effective_goal = critical_updates.get("funding_goal", float(c.get("funding_goal") or c.get("target_amount") or 0))
    effective_min = critical_updates.get("minimum_investment", float(c.get("minimum_investment") or c.get("min_investment") or 0))
    effective_max = critical_updates.get("maximum_investment", float(c.get("maximum_investment") or c.get("max_investment") or effective_goal))

    if effective_min > effective_goal:
        raise ValueError("Minimum investment cannot exceed funding target")
    if effective_max > 0 and effective_max < effective_min:
        raise ValueError("Maximum investment cannot be less than minimum investment")

    is_draft_or_pending_review = (
        camp_status == "draft"
        or verif_status in ("pending_review", "rejected", "corrections_requested")
    )

    set_fields: dict = {**presentation_updates, "updated_at": now}
    revision_entry: dict | None = None

    if is_draft_or_pending_review:
        # Direct edit + resubmit cleanly
        for k, v in critical_updates.items():
            set_fields[k] = v
            if k == "funding_goal":
                set_fields["target_amount"] = v
            elif k == "minimum_investment":
                set_fields["min_investment"] = v
            elif k == "maximum_investment":
                set_fields["max_investment"] = v
            elif k == "end_date":
                set_fields["deadline"] = v

        if critical_updates or presentation_updates:
            eq_dec = Decimal(str(set_fields.get("equity_offered", c.get("equity_offered") or 0)))
            goal_dec = Decimal(str(effective_goal))
            explicit_pre = (
                Decimal(str(set_fields["pre_money_valuation"]))
                if set_fields.get("pre_money_valuation") is not None
                else (
                    Decimal(str(c["pre_money_valuation"]))
                    if c.get("pre_money_valuation") is not None
                    else None
                )
            )
            pre_m, post_m = derive_valuations(goal_dec, eq_dec, explicit_pre)
            set_fields["pre_money_valuation"] = float(pre_m)
            set_fields["post_money_valuation"] = float(post_m)

        if verif_status in ("rejected", "corrections_requested"):
            set_fields["verification_status"] = "pending_review"
            set_fields["review_reason"] = None

        revision_entry = {
            "revision_id": f"REV-{uuid.uuid4().hex[:8].upper()}",
            "founder_id": f_str,
            "mode": "direct_update",
            "status": "applied",
            "fields": sorted(set(presentation_updates.keys()) | set(critical_updates.keys())),
            "modified_at": now.isoformat(),
        }
    else:
        # Active & already-approved campaign: critical changes MUST go to pending_revision!
        changed_critical: dict = {}
        for k, new_val in critical_updates.items():
            prev_raw = c.get(k)
            if k == "funding_goal" and prev_raw is None:
                prev_raw = c.get("target_amount")
            elif k == "minimum_investment" and prev_raw is None:
                prev_raw = c.get("min_investment")
            elif k == "maximum_investment" and prev_raw is None:
                prev_raw = c.get("max_investment")
            elif k == "end_date" and prev_raw is None:
                prev_raw = c.get("deadline")

            prev_cmp = prev_raw.isoformat() if isinstance(prev_raw, datetime) else prev_raw
            new_cmp = new_val.isoformat() if isinstance(new_val, datetime) else new_val
            if prev_cmp != new_cmp:
                changed_critical[k] = {
                    "previous": prev_cmp,
                    "proposed": new_cmp,
                }

        if changed_critical:
            existing_commitments_count = await db.investment_commitments.count_documents(
                {"campaign_id": {"$in": _id_variants(campaign_id)}}
            )
            pending_rev = {
                "revision_id": f"REV-{uuid.uuid4().hex[:8].upper()}",
                "founder_id": f_str,
                "status": "pending_review",
                "changes": changed_critical,
                "raw_proposed": {
                    k: (v.isoformat() if isinstance(v, datetime) else v)
                    for k, v in critical_updates.items()
                    if k in changed_critical
                },
                "has_existing_commitments": existing_commitments_count > 0,
                "submitted_at": now.isoformat(),
            }
            set_fields["pending_revision"] = pending_rev
            set_fields["has_pending_revision"] = True
            set_fields["revision_status"] = "pending_review"
            set_fields["revision_review_reason"] = None
            revision_entry = pending_rev
        elif presentation_updates:
            revision_entry = {
                "revision_id": f"REV-{uuid.uuid4().hex[:8].upper()}",
                "founder_id": f_str,
                "mode": "active_non_critical_update",
                "status": "applied",
                "fields": sorted(presentation_updates.keys()),
                "modified_at": now.isoformat(),
            }

    update_ops: dict = {"$set": set_fields}
    if revision_entry:
        update_ops["$push"] = {"revision_history": revision_entry}

    await db.campaigns.update_one({"_id": c["_id"]}, update_ops)
    updated = await db.campaigns.find_one({"_id": c["_id"]})
    return serialize_campaign(updated, serialize_startup(startup) if startup else None)


async def get_commitments_for_founder(founder_id: str) -> list[dict]:
    db = get_db()
    founder_campaigns = await get_founder_campaigns(founder_id)
    if not founder_campaigns:
        return []

    campaigns_by_id = {c["_id"]: c for c in founder_campaigns}
    campaign_id_variants: list = []
    for cid in campaigns_by_id:
        campaign_id_variants.extend(_id_variants(cid))

    # Build lightweight investor name & email lookup maps
    users_map: dict[str, dict] = {}
    async for u in db.users.find({}, {"name": 1, "email": 1}):
        users_map[str(u["_id"])] = u

    profiles_map: dict[str, dict] = {}
    for coll in (db.investor_profiles, db.investors):
        async for p in coll.find({}, {"full_name": 1, "user_id": 1}):
            profiles_map[str(p["_id"])] = p
            if p.get("user_id"):
                profiles_map[str(p["user_id"])] = p

    commitments = []
    seen_ids: set[str] = set()
    for coll in (db.investment_commitments, db.commitments):
        async for commitment in coll.find(
            {"campaign_id": {"$in": campaign_id_variants}}
        ).sort("created_at", -1):
            cid_str = str(commitment["_id"])
            if cid_str in seen_ids:
                continue
            seen_ids.add(cid_str)

            inv_id_str = str(commitment.get("investor_id", ""))
            prof = profiles_map.get(inv_id_str)
            user_doc = users_map.get(inv_id_str) or (
                users_map.get(str(prof.get("user_id"))) if prof and prof.get("user_id") else None
            )
            investor_name = (
                (prof.get("full_name") if prof else None)
                or (user_doc.get("name") if user_doc else None)
                or f"Investor #{inv_id_str[-6:]}"
            )
            investor_email = (user_doc.get("email") if user_doc else "") or ""

            camp_id_str = str(commitment.get("campaign_id", ""))
            camp = campaigns_by_id.get(camp_id_str, {})
            startup = camp.get("startup") or {}
            company_name = (
                startup.get("brand_name")
                or startup.get("legal_name")
                or camp.get("company_name")
                or "Startup"
            )
            campaign_name = camp.get("title") or camp.get("product_name") or "Fundraising Round"

            raw_status = str(commitment.get("status") or "Pending_Redirect")
            norm = raw_status.strip().lower()
            payment_status = commitment.get("payment_status")
            if not payment_status:
                if norm in (
                    "sent_to_merchant_banker",
                    "payment_successful",
                    "eligible_for_allocation",
                    "approved",
                    "validated",
                    "recorded",
                    "allocated",
                ):
                    payment_status = "Payment_Successful"
                elif norm in ("failed", "payment_failed"):
                    payment_status = "Payment_Failed"
                elif norm in ("cancelled", "rejected"):
                    payment_status = raw_status
                else:
                    payment_status = "Payment_Pending"

            allocation_status = commitment.get("eligibility_status")
            if not allocation_status:
                if norm == "allocated":
                    allocation_status = "Allocated"
                elif norm in (
                    "sent_to_merchant_banker",
                    "payment_successful",
                    "eligible_for_allocation",
                    "approved",
                    "validated",
                    "recorded",
                ):
                    allocation_status = "Eligible_For_Allocation"
                elif norm in ("failed", "payment_failed", "cancelled", "rejected"):
                    allocation_status = "Ineligible"
                else:
                    allocation_status = "Pending_Payment"

            ts = commitment.get("commitment_date") or commitment.get("created_at")
            ref = commitment.get("mock_aif_ref") or commitment.get("aif_reference")

            commitments.append({
                "_id": cid_str,
                "investor_id": inv_id_str,
                "investor_name": investor_name,
                "investor_email": investor_email,
                "campaign_id": camp_id_str,
                "company_name": company_name,
                "campaign_name": campaign_name,
                "amount_committed": commitment.get("amount_committed", 0),
                "allocated_amount": commitment.get("allocated_amount"),
                "shares_allocated": int(commitment.get("shares_allocated") or 0),
                "equity_allocated": commitment.get("equity_allocated")
                or commitment.get("equity_expected", 0),
                "aif_reference": ref,
                "mock_aif_ref": ref,
                "status": raw_status,
                "payment_status": payment_status,
                "allocation_status": allocation_status,
                "commitment_date": ts.isoformat() if hasattr(ts, "isoformat") else str(ts or ""),
                "created_at": ts.isoformat() if hasattr(ts, "isoformat") else str(ts or ""),
            })
    return commitments
