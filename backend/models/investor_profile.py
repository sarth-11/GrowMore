from datetime import datetime, timezone
from bson import ObjectId


def investor_profile_document(user_id: str, data: dict) -> dict:
    now = datetime.now(timezone.utc)
    reg_num = data.get("registration_number") or data.get("company_registration_number")

    doc = {
        "user_id": ObjectId(user_id) if ObjectId.is_valid(user_id) else user_id,
        "investor_type": data.get("investor_type", "individual"),
        "full_name": data.get("full_name") or data.get("name"),
        "phone_no": data.get("phone_no") or data.get("phone"),
        "country": data.get("country", "India"),
        "state": data.get("state"),
        "city": data.get("city"),
        "address": data.get("address"),
        "company_name": data.get("company_name"),
        "company_type": data.get("company_type"),
        "designation": data.get("designation"),
        "registration_number": reg_num,
        "company_registration_number": reg_num,
        "employee_id": data.get("employee_id"),
        "verification_status": "Pending",
        "verified_at": None,
        "created_at": now,
        "updated_at": now,
    }
    if "investor_type_id" in data:
        doc["investor_type_id"] = str(data["investor_type_id"])
    return doc


def serialize_investor_profile(doc: dict) -> dict:
    reg_num = doc.get("registration_number") or doc.get("company_registration_number")
    return {
        "_id": str(doc["_id"]),
        "user_id": str(doc.get("user_id", "")),
        "investor_type": doc.get("investor_type", "individual"),
        "full_name": doc.get("full_name") or doc.get("name", ""),
        "phone_no": doc.get("phone_no") or doc.get("phone", ""),
        "country": doc.get("country", "India"),
        "state": doc.get("state"),
        "city": doc.get("city"),
        "address": doc.get("address"),
        "company_name": doc.get("company_name"),
        "company_type": doc.get("company_type"),
        "designation": doc.get("designation"),
        "registration_number": reg_num,
        "company_registration_number": reg_num,
        "employee_id": doc.get("employee_id"),
        "verification_status": doc.get("verification_status", "Pending"),
        "verified_at": (
            doc["verified_at"].isoformat()
            if doc.get("verified_at") and isinstance(doc["verified_at"], datetime)
            else doc.get("verified_at")
        ),
        "created_at": doc["created_at"].isoformat() if isinstance(doc.get("created_at"), datetime) else str(doc.get("created_at")),
        "updated_at": doc["updated_at"].isoformat() if isinstance(doc.get("updated_at"), datetime) else str(doc.get("updated_at")),
    }
