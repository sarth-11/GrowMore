from datetime import datetime, timezone
from bson import ObjectId


def startup_document(founder_id: str, data: dict) -> dict:
    now = datetime.now(timezone.utc)
    reg_num = data.get("registration_number") or data.get("company_registration_number")

    doc = {
        "founder_user_id": ObjectId(founder_id) if ObjectId.is_valid(founder_id) else founder_id,
        "brand_name": data.get("brand_name", ""),
        "legal_name": data.get("legal_name", ""),
        "registration_number": reg_num,
        "company_registration_number": reg_num,
        "sector": data.get("sector"),
        "custom_sector": data.get("custom_sector"),
        "stage": data.get("stage"),
        "company_type": data.get("company_type"),
        "address": data.get("address"),
        "city": data.get("city"),
        "state": data.get("state"),
        "country": data.get("country", "India"),
        "monthly_revenue": data.get("monthly_revenue", 0),
        "product_details": data.get("product_details"),
        "traction_summary": data.get("traction_summary"),
        "website": data.get("website"),
        "pitch_deck": data.get("pitch_deck"),
        "created_at": now,
        "updated_at": now,
    }
    if "sector_type_id" in data:
        doc["sector_type_id"] = str(data["sector_type_id"])
    if "company_type_id" in data:
        doc["company_type_id"] = str(data["company_type_id"])
    return doc


def serialize_startup(doc: dict) -> dict:
    reg_num = doc.get("registration_number") or doc.get("company_registration_number")
    owner_id = doc.get("founder_user_id") or doc.get("founder_id") or doc.get("user_id") or ""
    return {
        "_id": str(doc["_id"]),
        "founder_user_id": str(owner_id),
        "brand_name": doc.get("brand_name", ""),
        "legal_name": doc.get("legal_name", ""),
        "registration_number": reg_num,
        "company_registration_number": reg_num,
        "sector": doc.get("sector"),
        "custom_sector": doc.get("custom_sector"),
        "stage": doc.get("stage"),
        "company_type": doc.get("company_type"),
        "address": doc.get("address") or doc.get("address_line1"),
        "city": doc.get("city"),
        "state": doc.get("state"),
        "country": doc.get("country", "India"),
        "monthly_revenue": doc.get("monthly_revenue", 0),
        "product_details": doc.get("product_details") or doc.get("product_summary"),
        "product_summary": doc.get("product_summary") or doc.get("product_details"),
        "traction_summary": doc.get("traction_summary"),
        "website": doc.get("website") or doc.get("website_url"),
        "pitch_deck": doc.get("pitch_deck") or doc.get("pitch_deck_url"),
        "pitch_deck_url": doc.get("pitch_deck_url") or doc.get("pitch_deck"),
        "created_at": doc["created_at"].isoformat() if isinstance(doc.get("created_at"), datetime) else str(doc.get("created_at")),
        "updated_at": doc["updated_at"].isoformat() if isinstance(doc.get("updated_at"), datetime) else str(doc.get("updated_at")),
    }
