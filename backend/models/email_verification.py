from datetime import datetime, timedelta, timezone


def email_verification_document(
    registration_id: str,
    email: str,
    otp_hash: str,
    ttl_seconds: int = 120,
    resend_cooldown_seconds: int = 30,
) -> dict:
    now = datetime.now(timezone.utc)
    return {
        "registration_id": registration_id,
        "email": email.lower().strip(),
        "otp_hash": otp_hash,
        "attempts": 0,
        "verified_at": None,
        "consumed_at": None,
        "created_at": now,
        "resend_available_at": now + timedelta(seconds=resend_cooldown_seconds),
        "expires_at": now + timedelta(seconds=ttl_seconds),
    }


def serialize_email_verification(doc: dict) -> dict:
    return {
        "_id": str(doc["_id"]),
        "registration_id": str(doc["registration_id"]),
        "email": doc["email"],
        "attempts": doc.get("attempts", 0),
        "verified_at": (
            doc["verified_at"].isoformat()
            if doc.get("verified_at") else None
        ),
        "created_at": doc["created_at"].isoformat(),
        "expires_at": doc["expires_at"].isoformat(),
}
