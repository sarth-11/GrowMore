"""
Secure CLI script to provision the initial GrowMore administrator account.

Usage (from backend/ directory):
    python -m scripts.create_initial_admin
"""
import asyncio
import getpass
import sys
from pathlib import Path
from typing import Any

from pydantic import ValidationError
from pymongo.errors import DuplicateKeyError, PyMongoError

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config.database import close_db, connect_db
from models.admin_model import admin_document
from repositories.admin_repository import (
    create_admin,
    ensure_admin_indexes,
    find_admin_by_email,
    normalize_email,
)
from schemas.admin_schema import AdminProvisionRequest
from utils.password import hash_password


async def provision_initial_admin(
    full_name: str,
    email: str,
    password: str,
) -> dict[str, Any]:
    """
    Idempotently create an administrator account in the `admins` collection.
    Never overwrites an existing administrator's password or creates duplicates.
    """
    await ensure_admin_indexes()
    normalized_email = normalize_email(email)

    existing_admin = await find_admin_by_email(normalized_email)
    if existing_admin:
        return {
            "created": False,
            "reason": "already_exists",
            "email": normalized_email,
            "admin_id": str(existing_admin["_id"]),
        }

    password_hash = hash_password(password)
    doc = admin_document(
        full_name=full_name,
        email=normalized_email,
        password_hash=password_hash,
        role="admin",
        is_active=True,
        is_verified=True,
    )

    try:
        created = await create_admin(doc)
    except DuplicateKeyError:
        existing_after_race = await find_admin_by_email(normalized_email)
        return {
            "created": False,
            "reason": "already_exists",
            "email": normalized_email,
            "admin_id": str(existing_after_race["_id"]) if existing_after_race else "",
        }

    return {
        "created": True,
        "email": created["email"],
        "full_name": created["full_name"],
        "role": created["role"],
        "admin_id": str(created["_id"]),
    }


def _collect_admin_input() -> AdminProvisionRequest:
    print("\n=== GrowMore Initial Administrator Provisioning ===\n")
    full_name = input("Full name: ")
    email = input("Email address: ")
    password = getpass.getpass("Password (min 8 chars, upper/lower/number/symbol): ")
    confirm_password = getpass.getpass("Confirm password: ")

    return AdminProvisionRequest(
        full_name=full_name,
        email=email,
        password=password,
        confirm_password=confirm_password,
    )


async def run_interactive_provisioning() -> int:
    try:
        validated = _collect_admin_input()
    except KeyboardInterrupt:
        print("\n[ABORTED] Provisioning cancelled by user.")
        return 1
    except ValidationError as exc:
        print("\n[VALIDATION ERROR] Please check your input:")
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", [])) or "input"
            print(f"  - {loc}: {err.get('msg', 'Invalid value')}")
        return 1

    connected = False
    try:
        await connect_db()
        connected = True
        result = await provision_initial_admin(
            full_name=validated.full_name,
            email=validated.email,
            password=validated.password,
        )
    except ValueError as exc:
        print(f"\n[ERROR] {exc}")
        return 1
    except PyMongoError:
        print("\n[ERROR] Database operation failed while provisioning administrator.")
        return 1
    except Exception:
        print("\n[ERROR] Unexpected error while provisioning administrator.")
        return 1
    finally:
        if connected:
            await close_db()

    if not result["created"]:
        print(
            f"\n[INFO] Administrator account for '{result['email']}' already exists "
            f"(id={result['admin_id']}). No duplicate account was created and the existing "
            "password was preserved."
        )
        return 0

    print(
        f"\n[SUCCESS] Created administrator account:\n"
        f"  - ID:    {result['admin_id']}\n"
        f"  - Name:  {result['full_name']}\n"
        f"  - Email: {result['email']}\n"
        f"  - Role:  {result['role']}"
    )
    return 0


def main() -> None:
    exit_code = asyncio.run(run_interactive_provisioning())
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
