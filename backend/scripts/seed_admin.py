"""
Seed script to create or update the default GrowMore Administrator account in `admins`.
Reads ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_NAME from .env via pydantic-settings.

Usage (from backend/ directory):
    python scripts/seed_admin.py
"""
import asyncio
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config.database import close_db, connect_db
from config.settings import settings
from models.admin_model import admin_document, utc_now
from repositories.admin_repository import (
    create_admin,
    ensure_admin_indexes,
    find_admin_by_email,
    update_admin,
)
from utils.password import hash_password


async def seed_admin() -> None:
    email = settings.ADMIN_EMAIL.strip().lower()
    password = settings.ADMIN_PASSWORD
    full_name = settings.ADMIN_NAME.strip() or "GrowMore Admin"

    if not email or not password:
        raise ValueError("ADMIN_EMAIL and ADMIN_PASSWORD must be configured in backend/.env")

    await connect_db()
    try:
        await ensure_admin_indexes()
        hashed = hash_password(password)
        existing = await find_admin_by_email(email)

        if existing:
            await update_admin(
                str(existing["_id"]),
                {
                    "full_name": full_name,
                    "name": full_name,
                    "password_hash": hashed,
                    "role": "admin",
                    "is_active": True,
                    "is_verified": True,
                    "updated_at": utc_now(),
                },
            )
            print(f"[SEED] Updated existing admin account in `admins`: {email} (id={existing['_id']})")
        else:
            doc = admin_document(
                full_name=full_name,
                email=email,
                password_hash=hashed,
                role="admin",
                is_active=True,
                is_verified=True,
            )
            created = await create_admin(doc)
            print(f"[SEED] Created admin account in `admins`: {email} (id={created['_id']})")
    finally:
        await close_db()


if __name__ == "__main__":
    asyncio.run(seed_admin())
