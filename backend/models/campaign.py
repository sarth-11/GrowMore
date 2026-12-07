from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from bson import ObjectId

CAMPAIGN_STATUSES = [
    "draft",
    "live",
    "active",
    "closed",
    "cancelled",
    "allocation_pending",
    "allocated",
    "funded",
]


def _to_iso(value: object) -> str:
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value) if value else ""


def derive_valuations(
    funding_goal: Decimal,
    equity_offered: Decimal,
    explicit_pre_money: Decimal | None = None,
) -> tuple[Decimal, Decimal]:
    """
    Compute Decimal pre-money and post-money valuations.
    If pre-money valuation is omitted, derive consistently from funding_goal and equity_offered:
      post_money = funding_goal / (equity_offered / 100)
      pre_money  = post_money - funding_goal
    """
    if explicit_pre_money is not None and explicit_pre_money > 0:
        pre_money = explicit_pre_money.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        post_money = (pre_money + funding_goal).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return pre_money, post_money

    if funding_goal > 0 and equity_offered > 0:
        post_money = ((funding_goal * Decimal("100")) / equity_offered).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        pre_money = max(Decimal("0.00"), post_money - funding_goal).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        return pre_money, post_money

    return Decimal("0.00"), funding_goal.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def campaign_document(
    startup_id: str,
    founder_id: str | None = None,
    data: dict | None = None,
    startup_name: str | None = None,
) -> dict:
    if data is None and isinstance(founder_id, dict):
        data = founder_id
        founder_id = None
    data = data or {}

    now = datetime.now(timezone.utc)
    resolved_startup_id = ObjectId(startup_id) if ObjectId.is_valid(str(startup_id)) else startup_id
    resolved_founder_id = (
        ObjectId(founder_id) if founder_id and ObjectId.is_valid(str(founder_id)) else founder_id
    )

    funding_goal = Decimal(str(data.get("target_amount") or data.get("funding_goal") or 0))
    equity_offered = Decimal(str(data.get("equity_offered") or 0))
    min_investment = Decimal(str(data.get("min_investment") or data.get("minimum_investment") or 10000))

    raw_max = data.get("max_investment") or data.get("maximum_investment")
    max_investment = Decimal(str(raw_max)) if raw_max is not None else funding_goal

    raw_existing_shares = data.get("existing_shares")
    existing_shares = int(raw_existing_shares) if raw_existing_shares else 100000

    raw_pre_money = data.get("pre_money_valuation")
    explicit_pre = Decimal(str(raw_pre_money)) if raw_pre_money is not None else None
    pre_money, post_money = derive_valuations(funding_goal, equity_offered, explicit_pre)

    deadline = data.get("deadline") or data.get("end_date")
    if isinstance(deadline, datetime) and deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)

    authoritative_brand = (startup_name or "").strip()
    title = data.get("title") or data.get("product_name") or (
        f"{authoritative_brand} Fundraising Round" if authoritative_brand else "Fundraising Round"
    )
    description = data.get("description") or data.get("pitch_story") or data.get("product_details") or ""

    doc: dict = {
        "startup_id": resolved_startup_id,
        "title": title,
        "product_name": data.get("product_name") or title,
        "description": description,
        "pitch_story": data.get("pitch_story") or description,
        "funding_goal": float(funding_goal),
        "target_amount": float(funding_goal),
        "amount_raised": 0,
        "raised_amount": 0,
        "investors_count": 0,
        "equity_offered": float(equity_offered),
        "minimum_investment": float(min_investment),
        "min_investment": float(min_investment),
        "maximum_investment": float(max_investment),
        "max_investment": float(max_investment),
        "existing_shares": existing_shares,
        "pre_money_valuation": float(pre_money),
        "post_money_valuation": float(post_money),
        "start_date": data.get("start_date") or now,
        "end_date": deadline,
        "deadline": deadline,
        "status": "live",
        "allocation_status": "not_ready",
        "allow_oversubscription": bool(data.get("allow_oversubscription", False)),
        "product_details": data.get("product_details"),
        "problem_statement": data.get("problem_statement"),
        "proposed_solution": data.get("proposed_solution"),
        "business_model": data.get("business_model"),
        "target_audience": data.get("target_audience"),
        "market_opportunity": data.get("market_opportunity"),
        "competitive_advantage": data.get("competitive_advantage"),
        "use_of_funds": data.get("use_of_funds"),
        "pitch_deck_url": data.get("pitch_deck_url"),
        "company_presentation_url": data.get("company_presentation_url"),
        "cover_image": data.get("cover_image") or data.get("cover_image_url"),
        "created_at": now,
        "updated_at": now,
    }
    if resolved_founder_id is not None:
        doc["founder_id"] = resolved_founder_id
        doc["created_by_user_id"] = resolved_founder_id

    return doc


def serialize_campaign(doc: dict, startup: dict | None = None) -> dict:
    raw_goal = doc.get("funding_goal")
    if raw_goal is None:
        raw_goal = doc.get("target_amount", 0)
    goal_dec = Decimal(str(raw_goal or 0))

    raw_raised = doc.get("amount_raised")
    if raw_raised is None:
        raw_raised = doc.get("raised_amount", 0)
    raised_dec = Decimal(str(raw_raised or 0))

    raw_min = doc.get("minimum_investment")
    if raw_min is None:
        raw_min = doc.get("min_investment", 0)

    raw_max = doc.get("maximum_investment")
    if raw_max is None:
        raw_max = doc.get("max_investment")
    if raw_max is None:
        raw_max = float(goal_dec)

    equity_dec = Decimal(str(doc.get("equity_offered") or 0))
    explicit_pre = (
        Decimal(str(doc["pre_money_valuation"]))
        if doc.get("pre_money_valuation") is not None
        else None
    )
    pre_money, post_money = derive_valuations(goal_dec, equity_dec, explicit_pre)
    existing_shares = int(doc.get("existing_shares") or 100000)

    end_date = doc.get("end_date") or doc.get("deadline")
    title = doc.get("title") or doc.get("product_name") or (
        startup.get("brand_name") if startup else None
    ) or "Fundraising Campaign"
    description = doc.get("description") or doc.get("pitch_story") or doc.get("product_details") or ""

    status_raw = str(doc.get("status", "live"))
    allocation_status = doc.get("allocation_status")
    if not allocation_status:
        norm = status_raw.lower()
        if norm == "allocated":
            allocation_status = "allocated"
        elif norm in ("closed", "funded", "allocation_pending"):
            allocation_status = "allocation_pending"
        else:
            allocation_status = "not_ready"

    remaining_dec = max(Decimal("0"), goal_dec - raised_dec)

    result = {
        "_id": str(doc["_id"]),
        "startup_id": str(doc.get("startup_id", "")),
        "founder_id": str(doc.get("founder_id") or doc.get("created_by_user_id") or ""),
        "title": title,
        "product_name": doc.get("product_name") or title,
        "description": description,
        "funding_goal": float(goal_dec),
        "target_amount": float(goal_dec),
        "amount_raised": float(raised_dec),
        "raised_amount": float(raised_dec),
        "remaining_funding": float(remaining_dec),
        "investors_count": int(doc.get("investors_count") or 0),
        "equity_offered": float(equity_dec),
        "minimum_investment": float(raw_min or 0),
        "min_investment": float(raw_min or 0),
        "maximum_investment": float(raw_max or 0),
        "max_investment": float(raw_max or 0),
        "existing_shares": existing_shares,
        "pre_money_valuation": float(pre_money),
        "post_money_valuation": float(post_money),
        "start_date": _to_iso(doc.get("start_date") or doc.get("created_at")),
        "end_date": _to_iso(end_date),
        "deadline": _to_iso(end_date),
        "status": status_raw,
        "verification_status": str(doc.get("verification_status") or "pending_review"),
        "review_reason": doc.get("review_reason"),
        "allocation_status": allocation_status,
        "total_shares_allocated": int(doc.get("total_shares_allocated") or 0),
        "allow_oversubscription": bool(doc.get("allow_oversubscription", False)),
        "product_details": doc.get("product_details"),
        "company_description": doc.get("company_description")
        or (startup.get("product_details") if startup else None),
        "problem_statement": doc.get("problem_statement"),
        "proposed_solution": doc.get("proposed_solution"),
        "business_model": doc.get("business_model"),
        "target_audience": doc.get("target_audience"),
        "market_opportunity": doc.get("market_opportunity"),
        "competitive_advantage": doc.get("competitive_advantage"),
        "use_of_funds": doc.get("use_of_funds"),
        "pitch_deck_url": doc.get("pitch_deck_url")
        or (startup.get("pitch_deck_url") if startup else None),
        "company_presentation_url": doc.get("company_presentation_url"),
        "has_pending_revision": bool(doc.get("has_pending_revision", False)),
        "revision_status": doc.get("revision_status"),
        "revision_review_reason": doc.get("revision_review_reason"),
        "pending_revision": doc.get("pending_revision"),
        "cover_image": doc.get("cover_image") or doc.get("cover_image_url"),
        "created_at": _to_iso(doc.get("created_at")),
        "updated_at": _to_iso(doc.get("updated_at")),
    }

    if startup:
        result["startup"] = startup
        result["company_name"] = startup.get("brand_name") or startup.get("legal_name") or ""

    return result
