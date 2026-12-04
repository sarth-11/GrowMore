from datetime import datetime, timezone

CAMPAIGN_STATUSES = ["draft", "active", "closed"]


def campaign_document(startup_id: str, data: dict) -> dict:
    now = datetime.now(timezone.utc)

    return {
        "startup_id": startup_id,
        "title": data["title"],
        "description": data["description"],
        "funding_goal": data["funding_goal"],
        "amount_raised": 0,
        "equity_offered": data["equity_offered"],
        "minimum_investment": data["minimum_investment"],
        "start_date": data["start_date"],
        "end_date": data["end_date"],
        "status": "draft",
        "product_details": data.get("product_details"),
        "cover_image": data.get("cover_image"),
        "created_at": now,
        "updated_at": now,
    }


def serialize_campaign(doc: dict, startup: dict | None = None) -> dict:
    result = {
        "_id": str(doc["_id"]),
        "startup_id": str(doc["startup_id"]),
        "title": doc["title"],
        "description": doc["description"],
        "funding_goal": doc["funding_goal"],
        "amount_raised": doc.get("amount_raised", 0),
        "equity_offered": doc["equity_offered"],
        "minimum_investment": doc["minimum_investment"],
        "start_date": doc["start_date"].isoformat(),
        "end_date": doc["end_date"].isoformat(),
        "status": doc["status"],
        "product_details": doc.get("product_details"),
        "cover_image": doc.get("cover_image"),
        "created_at": doc["created_at"].isoformat(),
        "updated_at": doc["updated_at"].isoformat(),
    }

    if startup:
        result["startup"] = startup

    return result