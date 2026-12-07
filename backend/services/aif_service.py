"""
AIF (Alternative Investment Fund) & Share Allocation Engine.

Implements:
1. Simulated investment commitment validation & creation in `investment_commitments`
   with provider-independent `payments` order initiation (`payment_service`).
2. Simulated payment confirmation lifecycle (`success` | `fail` | `cancel`) updating
   both `payments` and `investment_commitments` strictly server-side.
3. Founder AIF Share Allocation Preview & Final Confirmation using exact Decimal
   arithmetic, proportional oversubscription allocation, and largest-remainder
   reconciliation into `allocations`.
"""

import uuid
from datetime import datetime, timezone
from decimal import Decimal, ROUND_DOWN
from bson import ObjectId
from pymongo import ReturnDocument

from config.database import get_db
from models.campaign import derive_valuations, serialize_campaign
from models.commitment import commitment_document, serialize_commitment
from models.startup import serialize_startup
from services import payment_service
from services.investor_service import get_investor_lookup_ids

ELIGIBLE_COMMITMENT_STATUSES = {
    "sent_to_merchant_banker",
    "payment_successful",
    "eligible_for_allocation",
    "approved",
    "validated",
    "recorded",
    "allocated",
}

EXCLUDED_PENDING_STATUSES = {
    "pending",
    "pending_redirect",
    "payment_initiated",
    "payment_pending",
}

EXCLUDED_FAILED_STATUSES = {
    "failed",
    "payment_failed",
    "cancelled",
    "rejected",
}

ACTIVE_CAMPAIGN_STATUSES = {"live", "active"}
CLOSED_ALLOCATABLE_STATUSES = {"closed", "funded", "allocation_pending"}


def _id_variants(raw_id: object) -> list:
    s = str(raw_id or "")
    variants: list = [s]
    if ObjectId.is_valid(s):
        variants.append(ObjectId(s))
    return variants


def _generate_aif_reference() -> str:
    uid = uuid.uuid4().hex[:10].upper()
    return f"AIF-GM-{uid}"


def _as_utc(dt: object) -> datetime | None:
    if not isinstance(dt, datetime):
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


async def _find_campaign_and_startup(db, campaign_id: str) -> tuple[dict | None, dict | None]:
    if not ObjectId.is_valid(str(campaign_id)):
        return None, None
    campaign = await db.campaigns.find_one({"_id": ObjectId(str(campaign_id))})
    if not campaign:
        return None, None
    startup = None
    sid = campaign.get("startup_id")
    if sid:
        startup = await db.startups.find_one({"_id": {"$in": _id_variants(sid)}})
    return campaign, startup


def _campaign_belongs_to_founder(
    campaign: dict, startup: dict | None, founder_id: str
) -> bool:
    f_str = str(founder_id)
    for field in ("founder_id", "created_by_user_id"):
        val = campaign.get(field)
        if val is not None and str(val) == f_str:
            return True
    if startup:
        for field in ("founder_user_id", "founder_id", "user_id"):
            val = startup.get(field)
            if val is not None and str(val) == f_str:
                return True
    return False


async def _calculate_campaign_committed_total(db, campaign_id: str) -> Decimal:
    camp_variants = _id_variants(campaign_id)
    total = Decimal("0")
    seen_ids: set[str] = set()
    for coll in (db.investment_commitments, db.commitments):
        async for doc in coll.find({"campaign_id": {"$in": camp_variants}}):
            did = str(doc["_id"])
            if did in seen_ids:
                continue
            seen_ids.add(did)
            st = str(doc.get("status") or "").lower()
            if st in EXCLUDED_FAILED_STATUSES:
                continue
            total += Decimal(str(doc.get("amount_committed") or 0))
    return total


async def process_commitment(investor_id: str, campaign_id: str, amount: float | Decimal) -> dict:
    db = get_db()
    amount_dec = Decimal(str(amount))
    if amount_dec <= 0:
        raise ValueError("Investment amount must be positive")

    campaign, startup = await _find_campaign_and_startup(db, campaign_id)
    if not campaign:
        raise ValueError("Campaign not found")

    camp_status = str(campaign.get("status") or "").strip().lower()
    if camp_status not in ACTIVE_CAMPAIGN_STATUSES:
        raise ValueError("Campaign is not active or has already been closed")

    deadline_dt = _as_utc(campaign.get("end_date") or campaign.get("deadline"))
    if deadline_dt and deadline_dt <= datetime.now(timezone.utc):
        raise ValueError("Campaign deadline has already passed")

    funding_goal = Decimal(
        str(campaign.get("funding_goal") or campaign.get("target_amount") or 0)
    )
    equity_offered = Decimal(str(campaign.get("equity_offered") or 0))
    min_inv = Decimal(
        str(campaign.get("minimum_investment") or campaign.get("min_investment") or 10000)
    )
    raw_max = campaign.get("maximum_investment") or campaign.get("max_investment")
    max_inv = Decimal(str(raw_max)) if raw_max is not None else funding_goal

    if amount_dec < min_inv:
        raise ValueError(f"Minimum investment is ₹{min_inv:,.0f}")
    if max_inv > 0 and amount_dec > max_inv:
        raise ValueError(f"Maximum investment allowed is ₹{max_inv:,.0f}")

    allow_oversub = bool(campaign.get("allow_oversubscription", False))
    committed_total = await _calculate_campaign_committed_total(db, campaign_id)
    recorded_raised = Decimal(
        str(campaign.get("amount_raised") or campaign.get("raised_amount") or 0)
    )
    effective_used = max(committed_total, recorded_raised)
    remaining_capacity = max(Decimal("0"), funding_goal - effective_used)
    if not allow_oversub and amount_dec > remaining_capacity:
        raise ValueError(
            f"Campaign remaining capacity is ₹{remaining_capacity:,.0f}"
        )

    # Guard against duplicate active/pending commitment by the same investor
    investor_lookup_ids = await get_investor_lookup_ids(investor_id)
    camp_variants = _id_variants(campaign_id)
    for coll in (db.investment_commitments, db.commitments):
        duplicate = await coll.find_one(
            {
                "investor_id": {"$in": investor_lookup_ids},
                "campaign_id": {"$in": camp_variants},
                "status": {
                    "$in": [
                        "Pending_Redirect",
                        "Payment_Initiated",
                        "Payment_Pending",
                        "Payment_Successful",
                        "Eligible_For_Allocation",
                        "Sent_to_Merchant_Banker",
                        "Approved",
                        "Allocated",
                        "pending",
                        "validated",
                        "sent_to_merchant_banker",
                    ]
                },
            }
        )
        if duplicate:
            raise ValueError("You have already placed a commitment for this campaign")

    # Authoritative backend Decimal estimates
    equity_expected = Decimal("0")
    if funding_goal > 0 and equity_offered > 0:
        equity_expected = ((amount_dec / funding_goal) * equity_offered).quantize(
            Decimal("0.0001"), rounding=ROUND_DOWN
        )

    explicit_pre = (
        Decimal(str(campaign["pre_money_valuation"]))
        if campaign.get("pre_money_valuation") is not None
        else None
    )
    pre_money, _ = derive_valuations(funding_goal, equity_offered, explicit_pre)
    existing_shares = Decimal(str(campaign.get("existing_shares") or 100000))
    estimated_shares = 0
    if pre_money > 0:
        estimated_shares = int(
            ((existing_shares * amount_dec) / pre_money).to_integral_value(
                rounding=ROUND_DOWN
            )
        )

    startup_id_str = str(campaign.get("startup_id") or "")
    doc = commitment_document(
        investor_id=investor_id,
        campaign_id=campaign_id,
        amount=amount_dec,
        equity_expected=equity_expected,
        startup_id=startup_id_str or None,
        estimated_shares=estimated_shares,
        status="Pending_Redirect",
        payment_status="Payment_Pending",
        eligibility_status="pending_payment",
        mock_aif_ref="",
    )
    result = await db.investment_commitments.insert_one(doc)
    doc["_id"] = result.inserted_id

    # Initiate provider-independent payment order via payment_service
    payment_order = await payment_service.create_payment_order(
        investment_id=str(doc["_id"]),
        campaign_id=campaign_id,
        investor_id=investor_id,
        amount=amount_dec,
        provider="mock_aif",
    )
    await db.investment_commitments.update_one(
        {"_id": doc["_id"]},
        {"$set": {"payment_id": payment_order["payment_id"]}},
    )
    doc["payment_id"] = payment_order["payment_id"]

    campaign_data = serialize_campaign(
        campaign, serialize_startup(startup) if startup else None
    )
    serialized = serialize_commitment(doc, campaign_data)
    serialized["payment_id"] = payment_order["payment_id"]
    serialized["payment_order"] = payment_order
    serialized["next_action"] = "COMPLETE_SIMULATED_PAYMENT"
    serialized["simulation"] = True
    return serialized


async def simulate_commitment_payment(
    commitment_id: str,
    investor_id: str,
    outcome: str = "success",
    reason: str | None = None,
) -> dict:
    """
    Server-controlled simulated payment state machine:
      - outcome='success' -> Payment_Successful + Eligible_For_Allocation
      - outcome='fail'    -> Payment_Failed (ineligible for allocation)
      - outcome='cancel'  -> Cancelled (ineligible for allocation)
    Never relies on raw client-supplied status fields.
    """
    if outcome not in ("success", "fail", "cancel"):
        raise ValueError("Invalid payment outcome. Expected success, fail, or cancel.")

    if not ObjectId.is_valid(str(commitment_id)):
        raise ValueError("Commitment not found")

    db = get_db()
    investor_lookup_ids = await get_investor_lookup_ids(investor_id)
    query = {
        "_id": ObjectId(str(commitment_id)),
        "investor_id": {"$in": investor_lookup_ids},
    }

    target_coll = db.investment_commitments
    doc = await db.investment_commitments.find_one(query)
    if not doc:
        target_coll = db.commitments
        doc = await db.commitments.find_one(query)
    if not doc:
        raise ValueError("Commitment not found")

    norm_status = str(doc.get("status") or "").strip().lower()
    if norm_status == "allocated":
        raise ValueError("Shares have already been allocated for this commitment")
    if norm_status in (
        "sent_to_merchant_banker",
        "payment_successful",
        "eligible_for_allocation",
        "approved",
        "validated",
        "recorded",
    ):
        raise ValueError("Simulated payment has already been confirmed for this commitment")
    if norm_status in EXCLUDED_FAILED_STATUSES:
        raise ValueError("Failed or cancelled commitments cannot be reprocessed")
    if norm_status not in ("pending_redirect", "payment_initiated", "payment_pending", "pending", ""):
        raise ValueError(f"Commitment in status '{doc.get('status')}' cannot process simulated payment")

    campaign_id_str = str(doc.get("campaign_id") or "")
    campaign, startup = await _find_campaign_and_startup(db, campaign_id_str)
    if not campaign:
        raise ValueError("Associated campaign not found")

    now = datetime.now(timezone.utc)
    pending_filter = {
        "_id": doc["_id"],
        "investor_id": {"$in": investor_lookup_ids},
        "status": doc.get("status"),
    }

    if outcome == "fail":
        claimed_doc = await target_coll.find_one_and_update(
            pending_filter,
            {
                "$set": {
                    "status": "Payment_Failed",
                    "payment_status": "Payment_Failed",
                    "eligibility_status": "ineligible",
                    "failure_reason": reason or "Simulated payment failed",
                    "updated_at": now,
                }
            },
            return_document=ReturnDocument.AFTER,
        )
        if not claimed_doc:
            raise ValueError("Commitment status changed or simulated payment was already processed")
        await payment_service.mark_payment_failed(
            investment_id=str(doc["_id"]),
            reason=reason or "Simulated payment marked as failed",
            status_label="Payment_Failed",
        )
        updated_doc = claimed_doc
    elif outcome == "cancel":
        claimed_doc = await target_coll.find_one_and_update(
            pending_filter,
            {
                "$set": {
                    "status": "Cancelled",
                    "payment_status": "Cancelled",
                    "eligibility_status": "ineligible",
                    "failure_reason": reason or "Cancelled by investor",
                    "updated_at": now,
                }
            },
            return_document=ReturnDocument.AFTER,
        )
        if not claimed_doc:
            raise ValueError("Commitment status changed or simulated payment was already processed")
        await payment_service.mark_payment_failed(
            investment_id=str(doc["_id"]),
            reason=reason or "Cancelled by investor during simulated checkout",
            status_label="Cancelled",
        )
        updated_doc = claimed_doc
    else:
        camp_status = str(campaign.get("status") or "").lower()
        if camp_status not in ACTIVE_CAMPAIGN_STATUSES:
            raise ValueError("Campaign is no longer accepting payment confirmations")

        aif_ref = doc.get("mock_aif_ref") or doc.get("aif_reference") or _generate_aif_reference()
        claimed_doc = await target_coll.find_one_and_update(
            pending_filter,
            {
                "$set": {
                    "status": "Sent_to_Merchant_Banker",
                    "payment_status": "Payment_Successful",
                    "eligibility_status": "Eligible_For_Allocation",
                    "mock_aif_ref": aif_ref,
                    "aif_reference": aif_ref,
                    "confirmed_at": now,
                    "updated_at": now,
                }
            },
            return_document=ReturnDocument.AFTER,
        )
        if not claimed_doc:
            raise ValueError("Simulated payment has already been confirmed")

        await payment_service.mark_payment_success(
            investment_id=str(doc["_id"]),
            provider_payment_id=aif_ref,
        )
        amount_val = int(Decimal(str(doc.get("amount_committed") or 0)))

        await db.campaigns.update_one(
            {"_id": campaign["_id"]},
            {
                "$inc": {
                    "amount_raised": amount_val,
                    "raised_amount": amount_val,
                    "investors_count": 1,
                },
                "$set": {"updated_at": now},
            },
        )
        updated_doc = claimed_doc
    updated_campaign, _ = await _find_campaign_and_startup(db, campaign_id_str)
    campaign_data = serialize_campaign(
        updated_campaign or campaign,
        serialize_startup(startup) if startup else None,
    )
    serialized = serialize_commitment(updated_doc, campaign_data)
    serialized["simulation"] = True
    return serialized


async def confirm_simulated_payment(commitment_id: str, investor_id: str) -> dict:
    return await simulate_commitment_payment(
        commitment_id=commitment_id,
        investor_id=investor_id,
        outcome="success",
    )


async def get_commitment_status(commitment_id: str, investor_id: str) -> dict | None:
    if not ObjectId.is_valid(str(commitment_id)):
        return None
    db = get_db()
    investor_lookup_ids = await get_investor_lookup_ids(investor_id)
    query = {
        "_id": ObjectId(str(commitment_id)),
        "investor_id": {"$in": investor_lookup_ids},
    }
    doc = await db.investment_commitments.find_one(query)
    if not doc:
        doc = await db.commitments.find_one(query)
    if not doc:
        return None
    campaign, startup = await _find_campaign_and_startup(db, str(doc.get("campaign_id", "")))
    camp_data = serialize_campaign(
        campaign, serialize_startup(startup) if startup else None
    ) if campaign else None
    return serialize_commitment(doc, camp_data)


async def _resolve_investor_details(db, investor_lookup: str) -> dict:
    variants = _id_variants(investor_lookup)

    user_doc = await db.users.find_one({"_id": {"$in": variants}})
    profile_doc = None
    if user_doc:
        profile_doc = await db.investor_profiles.find_one(
            {"user_id": {"$in": _id_variants(user_doc["_id"])}}
        )
    else:
        for coll in (db.investor_profiles, db.investors):
            prof = await coll.find_one({"_id": {"$in": variants}})
            if prof:
                profile_doc = prof
                uid = prof.get("user_id")
                if uid:
                    user_doc = await db.users.find_one({"_id": {"$in": _id_variants(uid)}})
                break

    name = (
        (profile_doc.get("full_name") if profile_doc else None)
        or (user_doc.get("name") if user_doc else None)
        or f"Investor #{str(investor_lookup)[-6:]}"
    )
    email = (user_doc.get("email") if user_doc else "") or ""

    is_active = user_doc.get("is_active", True) if user_doc else True
    kyc_status = (user_doc.get("kyc_status") if user_doc else "") or ""
    prof_status = (profile_doc.get("verification_status") if profile_doc else "") or ""

    is_ineligible = (not is_active) or (kyc_status.lower() == "rejected") or (
        prof_status.lower() == "rejected"
    )

    canonical_investor_key = str(user_doc["_id"]) if user_doc else str(investor_lookup)
    return {
        "canonical_key": canonical_investor_key,
        "name": name,
        "email": email,
        "is_ineligible": is_ineligible,
    }


def _reconcile_allocations(
    eligible_rows: list[dict],
    existing_shares: Decimal,
    pre_money_valuation: Decimal,
    equity_offered: Decimal,
    funding_target: Decimal,
) -> dict:
    """
    Compute exact Decimal share & equity allocations with proportional oversubscription handling:
      - If total_eligible > funding_target (>0):
          Allocation Ratio = funding_target / total_eligible
          Allocated Amount_i = floor(eligible_amount_i * Allocation Ratio), reconciled to sum == funding_target
      - New Shares = floor(Existing Shares * Effective Allocated Funding / Pre-money Valuation)
      - Investor Equity % = (Allocated Amount_i / Effective Allocated Funding) * Equity Offered
      - Investor Shares   = New Shares * (Allocated Amount_i / Effective Allocated Funding)
    """
    total_eligible = sum(
        (Decimal(str(r["amount_committed"])) for r in eligible_rows), Decimal("0")
    )
    if total_eligible <= 0 or pre_money_valuation <= 0 or not eligible_rows:
        return {
            "total_eligible": Decimal("0"),
            "total_allocated": Decimal("0"),
            "is_oversubscribed": False,
            "allocation_ratio": Decimal("1"),
            "total_new_shares": 0,
            "total_post_shares": int(existing_shares),
            "rows": [],
        }

    is_oversubscribed = funding_target > 0 and total_eligible > funding_target
    allocation_ratio = (
        (funding_target / total_eligible) if is_oversubscribed else Decimal("1")
    )
    effective_total = funding_target if is_oversubscribed else total_eligible

    # Step 1: Reconcile Allocated Investment Amounts in integer INR
    calcs: list[dict] = []
    allocated_inr_sum = Decimal("0")
    for row in eligible_rows:
        elig_amt = Decimal(str(row["amount_committed"]))
        if is_oversubscribed:
            exact_alloc = elig_amt * allocation_ratio
            floor_alloc = exact_alloc.to_integral_value(rounding=ROUND_DOWN)
            alloc_rem = exact_alloc - floor_alloc
        else:
            floor_alloc = elig_amt
            alloc_rem = Decimal("0")
        allocated_inr_sum += floor_alloc
        calcs.append(
            {
                **row,
                "eligible_dec": elig_amt,
                "allocated_dec": floor_alloc,
                "alloc_rem": alloc_rem,
            }
        )

    if is_oversubscribed:
        inr_gap = int((effective_total - allocated_inr_sum).to_integral_value(rounding=ROUND_DOWN))
        if inr_gap > 0:
            ranked_inr = sorted(
                range(len(calcs)),
                key=lambda idx: (-calcs[idx]["alloc_rem"], -calcs[idx]["eligible_dec"], calcs[idx]["commitment_id"]),
            )
            for idx in ranked_inr[:inr_gap]:
                calcs[idx]["allocated_dec"] += Decimal("1")

    effective_total = sum((c["allocated_dec"] for c in calcs), Decimal("0"))

    # Step 2: Formula 1 - Total New Shares
    raw_new_shares = (existing_shares * effective_total) / pre_money_valuation
    total_new_shares = int(raw_new_shares.to_integral_value(rounding=ROUND_DOWN))
    total_post_shares = int(existing_shares) + total_new_shares

    # Step 3: Formulas 2 & 3 - Individual Equity % and Shares
    allocated_share_sum = 0
    equity_sum = Decimal("0")

    for c in calcs:
        ratio = (c["allocated_dec"] / effective_total) if effective_total > 0 else Decimal("0")
        exact_shares = Decimal(total_new_shares) * ratio
        floor_shares = int(exact_shares.to_integral_value(rounding=ROUND_DOWN))
        c["shares"] = floor_shares
        c["share_remainder"] = exact_shares - Decimal(floor_shares)
        allocated_share_sum += floor_shares

        exact_equity = equity_offered * ratio
        floor_equity = exact_equity.quantize(Decimal("0.0001"), rounding=ROUND_DOWN)
        c["equity_dec"] = floor_equity
        c["equity_remainder"] = exact_equity - floor_equity
        equity_sum += floor_equity

    remaining_shares = max(0, total_new_shares - allocated_share_sum)
    if remaining_shares > 0:
        ranked_shares = sorted(
            range(len(calcs)),
            key=lambda idx: (-calcs[idx]["share_remainder"], -calcs[idx]["allocated_dec"], calcs[idx]["commitment_id"]),
        )
        for idx in ranked_shares[:remaining_shares]:
            calcs[idx]["shares"] += 1

    max_equity_units = int((equity_offered * Decimal("10000")).to_integral_value(rounding=ROUND_DOWN))
    current_equity_units = int((equity_sum * Decimal("10000")).to_integral_value(rounding=ROUND_DOWN))
    equity_gap_units = max(0, max_equity_units - current_equity_units)
    if equity_gap_units > 0:
        ranked_equity = sorted(
            range(len(calcs)),
            key=lambda idx: (-calcs[idx]["equity_remainder"], -calcs[idx]["allocated_dec"], calcs[idx]["commitment_id"]),
        )
        for idx in ranked_equity[:equity_gap_units]:
            calcs[idx]["equity_dec"] += Decimal("0.0001")

    finalized: list[dict] = []
    for item in calcs:
        finalized.append(
            {
                "commitment_id": item["commitment_id"],
                "investor_id": item["investor_id"],
                "investor_name": item["investor_name"],
                "investor_email": item["investor_email"],
                "amount_committed": float(item["eligible_dec"]),
                "eligible_amount": float(item["eligible_dec"]),
                "allocated_amount": float(item["allocated_dec"]),
                "allocation_ratio": float(allocation_ratio.quantize(Decimal("0.0001"), rounding=ROUND_DOWN)),
                "shares": int(item["shares"]),
                "equity_pct": float(item["equity_dec"]),
                "mock_aif_ref": item["mock_aif_ref"],
                "commitment_status": item["status"],
                "allocation_status": "Allocated"
                if str(item["status"]).lower() == "allocated"
                else "Eligible",
            }
        )

    return {
        "total_eligible": total_eligible,
        "total_allocated": effective_total,
        "is_oversubscribed": is_oversubscribed,
        "allocation_ratio": allocation_ratio.quantize(Decimal("0.0001"), rounding=ROUND_DOWN),
        "total_new_shares": total_new_shares,
        "total_post_shares": total_post_shares,
        "rows": finalized,
    }


async def get_campaign_aif_preview(
    campaign_id: str,
    founder_id: str,
    existing_shares_override: int | None = None,
    pre_money_override: float | None = None,
) -> dict:
    db = get_db()
    campaign, startup = await _find_campaign_and_startup(db, campaign_id)
    if not campaign:
        raise ValueError("Campaign not found")
    if not _campaign_belongs_to_founder(campaign, startup, founder_id):
        raise ValueError("You are not authorized to access AIF allocation for this campaign")

    camp_variants = _id_variants(campaign_id)
    raw_docs: list[dict] = []
    seen_ids: set[str] = set()
    for coll in (db.investment_commitments, db.commitments):
        async for doc in coll.find({"campaign_id": {"$in": camp_variants}}).sort("created_at", 1):
            did = str(doc["_id"])
            if did in seen_ids:
                continue
            seen_ids.add(did)
            raw_docs.append(doc)

    eligible_candidates: list[dict] = []
    excluded_rows: list[dict] = []
    seen_eligible_investors: set[str] = set()
    successful_payments_count = 0

    for doc in raw_docs:
        inv_id_str = str(doc.get("investor_id") or "")
        info = await _resolve_investor_details(db, inv_id_str)
        raw_status = str(doc.get("status") or "Pending_Redirect")
        norm_status = raw_status.strip().lower()
        amt = float(doc.get("amount_committed") or 0)

        if norm_status in ELIGIBLE_COMMITMENT_STATUSES:
            successful_payments_count += 1

        exclusion_reason: str | None = None
        if info["is_ineligible"]:
            exclusion_reason = "Ineligible Investor Account"
        elif norm_status in EXCLUDED_FAILED_STATUSES:
            exclusion_reason = f"Ineligible Status ({raw_status})"
        elif norm_status in EXCLUDED_PENDING_STATUSES:
            exclusion_reason = "Payment Pending (Not Confirmed)"
        elif norm_status not in ELIGIBLE_COMMITMENT_STATUSES:
            exclusion_reason = f"Unsupported Status ({raw_status})"
        elif info["canonical_key"] in seen_eligible_investors:
            exclusion_reason = "Duplicate Commitment"

        if exclusion_reason:
            excluded_rows.append(
                {
                    "commitment_id": str(doc["_id"]),
                    "investor_id": inv_id_str,
                    "investor_name": info["name"],
                    "investor_email": info["email"],
                    "amount_committed": amt,
                    "eligible_amount": 0.0,
                    "allocated_amount": 0.0,
                    "shares": 0,
                    "equity_pct": 0.0,
                    "status": raw_status,
                    "reason": exclusion_reason,
                }
            )
            continue

        seen_eligible_investors.add(info["canonical_key"])
        eligible_candidates.append(
            {
                "commitment_id": str(doc["_id"]),
                "investor_id": inv_id_str,
                "investor_name": info["name"],
                "investor_email": info["email"],
                "amount_committed": amt,
                "mock_aif_ref": doc.get("mock_aif_ref") or doc.get("aif_reference") or "",
                "status": raw_status,
            }
        )

    funding_goal = Decimal(
        str(campaign.get("funding_goal") or campaign.get("target_amount") or 0)
    )
    equity_offered = Decimal(str(campaign.get("equity_offered") or 0))
    existing_shares = Decimal(
        str(
            existing_shares_override
            if existing_shares_override is not None
            else (campaign.get("existing_shares") or 100000)
        )
    )
    explicit_pre = (
        Decimal(str(pre_money_override))
        if pre_money_override is not None
        else (
            Decimal(str(campaign["pre_money_valuation"]))
            if campaign.get("pre_money_valuation") is not None
            else None
        )
    )
    pre_money, post_money = derive_valuations(funding_goal, equity_offered, explicit_pre)

    calc_result = _reconcile_allocations(
        eligible_candidates, existing_shares, pre_money, equity_offered, funding_goal
    )

    startup_data = serialize_startup(startup) if startup else None
    camp_data = serialize_campaign(campaign, startup_data)
    existing_allocation = await db.allocations.find_one(
        {"campaign_id": {"$in": camp_variants}}
    )

    camp_norm = str(campaign.get("status") or "").lower()
    can_allocate = (
        camp_norm in CLOSED_ALLOCATABLE_STATUSES
        and existing_allocation is None
        and len(calc_result["rows"]) > 0
        and calc_result["total_new_shares"] > 0
    )

    return {
        "campaign": camp_data,
        "startup": startup_data,
        "company_name": (
            (startup_data.get("brand_name") or startup_data.get("legal_name"))
            if startup_data
            else camp_data.get("company_name") or camp_data.get("title")
        ),
        "campaign_name": camp_data.get("title"),
        "funding_target": float(funding_goal),
        "pre_money_valuation": float(pre_money),
        "post_money_valuation": float(post_money),
        "equity_offered": float(equity_offered),
        "existing_shares": int(existing_shares),
        "total_commitments_count": len(raw_docs),
        "successful_payments_count": successful_payments_count,
        "ineligible_commitments_count": len(excluded_rows),
        "total_eligible_investment": float(calc_result["total_eligible"]),
        "total_allocated_investment": float(calc_result["total_allocated"]),
        "is_oversubscribed": calc_result["is_oversubscribed"],
        "allocation_ratio": float(calc_result["allocation_ratio"]),
        "allocation_policy": "Proportional Oversubscription Allocation (Funding Target / Total Eligible)"
        if calc_result["is_oversubscribed"]
        else "Full Eligible Allocation (100%)",
        "eligible_investors_count": len(calc_result["rows"]),
        "total_new_shares": calc_result["total_new_shares"],
        "total_post_investment_shares": calc_result["total_post_shares"],
        "allocation_status": "allocated"
        if existing_allocation or camp_norm == "allocated"
        else ("allocation_pending" if camp_norm in CLOSED_ALLOCATABLE_STATUSES else "not_ready"),
        "can_allocate": can_allocate,
        "eligible_investors": calc_result["rows"],
        "excluded_commitments": excluded_rows,
        "allocated_at": (
            existing_allocation["created_at"].isoformat()
            if existing_allocation and isinstance(existing_allocation.get("created_at"), datetime)
            else None
        ),
    }


async def execute_campaign_aif_allocation(
    campaign_id: str,
    founder_id: str,
    existing_shares_override: int | None = None,
    pre_money_override: float | None = None,
) -> dict:
    db = get_db()
    campaign, startup = await _find_campaign_and_startup(db, campaign_id)
    if not campaign:
        raise ValueError("Campaign not found")
    if not _campaign_belongs_to_founder(campaign, startup, founder_id):
        raise ValueError("You are not authorized to allocate shares for this campaign")

    camp_status = str(campaign.get("status") or "").strip().lower()
    if camp_status in ACTIVE_CAMPAIGN_STATUSES:
        raise ValueError("Close the campaign before allocating shares")
    if camp_status == "cancelled":
        raise ValueError("Cannot allocate shares for a cancelled campaign")
    if camp_status == "allocated":
        raise ValueError("Shares have already been allocated for this campaign")

    camp_variants = _id_variants(campaign_id)
    if await db.allocations.find_one({"campaign_id": {"$in": camp_variants}}):
        raise ValueError("Shares have already been allocated for this campaign")

    preview = await get_campaign_aif_preview(
        campaign_id,
        founder_id,
        existing_shares_override=existing_shares_override,
        pre_money_override=pre_money_override,
    )

    eligible_rows = preview["eligible_investors"]
    if not eligible_rows or preview["total_allocated_investment"] <= 0:
        raise ValueError("No eligible confirmed investments available to allocate")
    if preview["total_new_shares"] <= 0:
        raise ValueError("Calculated new shares must be greater than zero")

    sum_shares = sum(r["shares"] for r in eligible_rows)
    sum_equity = sum(Decimal(str(r["equity_pct"])) for r in eligible_rows)
    if sum_shares > preview["total_new_shares"]:
        raise ValueError("Share reconciliation invariant failed")
    if sum_equity > Decimal(str(preview["equity_offered"])) + Decimal("0.0001"):
        raise ValueError("Equity reconciliation invariant failed")

    now = datetime.now(timezone.utc)
    resolved_startup_id = campaign.get("startup_id")
    allocation_doc = {
        "campaign_id": campaign["_id"],
        "startup_id": resolved_startup_id,
        "founder_id": ObjectId(founder_id) if ObjectId.is_valid(str(founder_id)) else founder_id,
        "existing_shares": preview["existing_shares"],
        "new_shares": preview["total_new_shares"],
        "post_investment_shares": preview["total_post_investment_shares"],
        "pre_money_valuation": preview["pre_money_valuation"],
        "post_money_valuation": preview["post_money_valuation"],
        "total_eligible_investment": preview["total_eligible_investment"],
        "total_allocated_investment": preview["total_allocated_investment"],
        "is_oversubscribed": preview["is_oversubscribed"],
        "allocation_ratio": preview["allocation_ratio"],
        "allocation_policy": preview["allocation_policy"],
        "equity_offered": preview["equity_offered"],
        "allocations": eligible_rows,
        "excluded_commitments_count": len(preview["excluded_commitments"]),
        "status": "Allocated",
        "created_at": now,
        "updated_at": now,
    }
    alloc_res = await db.allocations.insert_one(allocation_doc)
    allocation_id = alloc_res.inserted_id

    for row in eligible_rows:
        cid_str = str(row["commitment_id"])
        cid_variants = _id_variants(cid_str)
        cid_obj = ObjectId(cid_str) if ObjectId.is_valid(cid_str) else cid_str
        aif_ref = row.get("mock_aif_ref") or _generate_aif_reference()
        alloc_share_count = int(row["shares"])
        update_payload = {
            "status": "Allocated",
            "payment_status": "Payment_Successful",
            "eligibility_status": "Allocated",
            "allocated_amount": float(row["allocated_amount"]),
            "allocated_shares": alloc_share_count,
            "shares_allocated": alloc_share_count,
            "equity_allocated": float(row["equity_pct"]),
            "equity_expected": float(row["equity_pct"]),
            "allocation_id": allocation_id,
            "mock_aif_ref": aif_ref,
            "aif_reference": aif_ref,
            "allocated_at": now,
            "updated_at": now,
        }
        await db.investment_commitments.update_one(
            {"_id": {"$in": cid_variants}}, {"$set": update_payload}
        )
        await db.commitments.update_one(
            {"_id": {"$in": cid_variants}}, {"$set": update_payload}
        )

        await db.mock_aif.update_one(
            {"commitment_id": {"$in": cid_variants}},
            {
                "$set": {
                    "aif_reference": aif_ref,
                    "commitment_id": cid_obj,
                    "investor_id": ObjectId(row["investor_id"])
                    if ObjectId.is_valid(row["investor_id"])
                    else row["investor_id"],
                    "campaign_id": campaign["_id"],
                    "amount_invested": int(Decimal(str(row["allocated_amount"]))),
                    "allocated_shares": alloc_share_count,
                    "shares_allocated": alloc_share_count,
                    "equity_allocated": float(row["equity_pct"]),
                    "status": "Allocated",
                    "allocation_date": now,
                    "updated_at": now,
                },
                "$setOnInsert": {"created_at": now},
            },
            upsert=True,
        )

    await db.campaigns.update_one(
        {"_id": campaign["_id"]},
        {
            "$set": {
                "status": "allocated",
                "allocation_status": "allocated",
                "existing_shares": preview["existing_shares"],
                "pre_money_valuation": preview["pre_money_valuation"],
                "post_money_valuation": preview["post_money_valuation"],
                "total_shares_allocated": sum_shares,
                "new_shares_issued": preview["total_new_shares"],
                "allocated_at": now,
                "updated_at": now,
            }
        },
    )

    return await get_campaign_aif_preview(
        campaign_id,
        founder_id,
        existing_shares_override=preview["existing_shares"],
        pre_money_override=preview["pre_money_valuation"],
    )
