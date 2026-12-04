import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

import httpx
from bson import ObjectId
from pymongo.errors import ConnectionFailure

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config.database import close_db, connect_db, get_client, get_db
from config.settings import settings
from main import app
from models.admin_model import admin_document
from repositories.admin_repository import ensure_admin_indexes
from utils.jwt import create_access_token
from utils.password import hash_password


class AdminDashboardIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self._orig_db_name = settings.DB_NAME
        settings.DB_NAME = "growmore_test_admin_dashboard"
        await close_db()
        await connect_db()
        await get_client().drop_database(settings.DB_NAME)
        await connect_db()
        await ensure_admin_indexes()
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        )

    async def asyncTearDown(self) -> None:
        await self.client.aclose()
        await get_client().drop_database(settings.DB_NAME)
        await close_db()
        settings.DB_NAME = self._orig_db_name

    async def _seed_admin(self, email: str = "admin@growmore.in", full_name: str = "Lead Admin") -> tuple[ObjectId, str]:
        db = get_db()
        doc = admin_document(
            full_name=full_name,
            email=email,
            password_hash=hash_password("StrongPass@123"),
        )
        res = await db.admins.insert_one(doc)
        token = create_access_token(str(res.inserted_id), role="admin")
        return res.inserted_id, token

    async def test_01_dashboard_endpoints_require_admin_auth(self) -> None:
        unauth_summary = await self.client.get("/api/v1/admin/dashboard/summary")
        self.assertEqual(unauth_summary.status_code, 401)

        unauth_recent = await self.client.get("/api/v1/admin/dashboard/recent-activities")
        self.assertEqual(unauth_recent.status_code, 401)

        db = get_db()
        now = datetime.now(timezone.utc)
        investor_id = (
            await db.users.insert_one(
                {
                    "name": "Ravi Investor",
                    "email": "ravi@investor.in",
                    "role": "investor",
                    "password_hash": hash_password("Secret@123"),
                    "is_active": True,
                    "created_at": now,
                }
            )
        ).inserted_id
        founder_id = (
            await db.users.insert_one(
                {
                    "name": "Meera Founder",
                    "email": "meera@founder.in",
                    "role": "founder",
                    "password_hash": hash_password("Secret@123"),
                    "is_active": True,
                    "created_at": now,
                }
            )
        ).inserted_id

        investor_token = create_access_token(str(investor_id), role="investor")
        founder_token = create_access_token(str(founder_id), role="founder")

        for token in (investor_token, founder_token):
            headers = {"Authorization": f"Bearer {token}"}
            resp_sum = await self.client.get("/api/v1/admin/dashboard/summary", headers=headers)
            self.assertEqual(resp_sum.status_code, 403)
            resp_act = await self.client.get(
                "/api/v1/admin/dashboard/recent-activities", headers=headers
            )
            self.assertEqual(resp_act.status_code, 403)

    async def test_02_dashboard_summary_aggregates_and_deduplicates_email_identities(self) -> None:
        admin_id, admin_token = await self._seed_admin(
            email="shared@growmore.in", full_name="Priya Admin"
        )
        db = get_db()
        now = datetime.now(timezone.utc)

        # Shared email also registered as an investor -> unique email count across users+admins must NOT double-count
        inv_shared = (
            await db.users.insert_one(
                {
                    "name": "Priya Investor",
                    "email": "shared@growmore.in",
                    "role": "investor",
                    "is_active": True,
                    "created_at": now,
                }
            )
        ).inserted_id
        inv_other = (
            await db.users.insert_one(
                {
                    "name": "Arjun Investor",
                    "email": "arjun@growmore.in",
                    "role": "investor",
                    "is_active": True,
                    "created_at": now,
                }
            )
        ).inserted_id
        founder = (
            await db.users.insert_one(
                {
                    "name": "Kavya Founder",
                    "email": "kavya@startup.in",
                    "role": "founder",
                    "is_active": True,
                    "created_at": now,
                }
            )
        ).inserted_id

        startup_id = (
            await db.startups.insert_one(
                {
                    "founder_user_id": founder,
                    "brand_name": "NovaGrid",
                    "legal_name": "NovaGrid Tech Pvt Ltd",
                    "sector": "CleanTech",
                    "stage": "Seed",
                    "created_at": now,
                }
            )
        ).inserted_id

        c_active = (
            await db.campaigns.insert_one(
                {
                    "startup_id": startup_id,
                    "title": "NovaGrid Seed",
                    "status": "Active",
                    "funding_goal": 5000000,
                    "amount_raised": 1500000,
                    "created_at": now,
                }
            )
        ).inserted_id
        await db.campaigns.insert_many(
            [
                {"startup_id": startup_id, "title": "NovaGrid Draft", "status": "Draft", "created_at": now},
                {"startup_id": startup_id, "title": "NovaGrid Closed", "status": "Closed", "created_at": now},
            ]
        )

        # 2 commitments, sharing 1 distinct AIF ref with mock_aif
        await db.investment_commitments.insert_many(
            [
                {
                    "investor_id": inv_shared,
                    "campaign_id": c_active,
                    "amount_committed": 250000,
                    "equity_expected": 0.5,
                    "mock_aif_ref": "AIF-SIM-001",
                    "status": "Sent_to_Merchant_Banker",
                    "commitment_date": now,
                },
                {
                    "investor_id": inv_other,
                    "campaign_id": c_active,
                    "amount_committed": 150000,
                    "equity_expected": 0.3,
                    "mock_aif_ref": "AIF-SIM-002",
                    "status": "Pending_Redirect",
                    "commitment_date": now,
                },
            ]
        )
        await db.mock_aif.insert_one(
            {
                "aif_reference": "AIF-SIM-001",
                "commitment_id": ObjectId(),
                "investor_id": inv_shared,
                "campaign_id": c_active,
                "amount_invested": 250000,
                "equity_allocated": 0.5,
                "status": "Recorded",
                "allocation_date": now,
            }
        )

        await db.admin_audit_logs.insert_one(
            {
                "admin_id": str(admin_id),
                "admin_email": "shared@growmore.in",
                "action": "campaign_status_updated",
                "target_type": "campaign",
                "target_id": str(c_active),
                "details": {"status": "Active"},
                "created_at": now,
            }
        )

        headers = {"Authorization": f"Bearer {admin_token}"}
        resp = await self.client.get("/api/v1/admin/dashboard/summary", headers=headers)
        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()["data"]

        # Unique emails across users + admins: shared@growmore.in, arjun@growmore.in, kavya@startup.in => 3
        self.assertEqual(data["users"]["total"], 3)
        self.assertEqual(data["users"]["admins"], 1)
        self.assertEqual(data["users"]["investors"], 2)
        self.assertEqual(data["users"]["startups"], 1)

        self.assertEqual(data["startups"]["total"], 1)
        self.assertEqual(data["campaigns"]["total"], 3)
        self.assertEqual(data["campaigns"]["active"], 1)
        self.assertEqual(data["campaigns"]["draft"], 1)
        self.assertEqual(data["campaigns"]["closed"], 1)

        self.assertEqual(data["investments"]["total_commitments"], 2)
        self.assertEqual(data["investments"]["total_committed_amount"], 400000.0)
        self.assertEqual(
            data["investments"]["status_breakdown"],
            {"Sent_to_Merchant_Banker": 1, "Pending_Redirect": 1},
        )

        self.assertEqual(data["mock_aif"]["total_records"], 2)
        self.assertEqual(data["mock_aif"]["total_references"], 2)
        self.assertEqual(data["mock_aif"]["total_allocations"], 2)
        self.assertEqual(
            data["mock_aif"]["status_breakdown"],
            {"Recorded": 1, "Pending_Redirect": 1},
        )

        # Verify recent activities resolves admin_name and audit log search works
        recent_resp = await self.client.get(
            "/api/v1/admin/dashboard/recent-activities?limit=5", headers=headers
        )
        self.assertEqual(recent_resp.status_code, 200, recent_resp.text)
        recent_data = recent_resp.json()["data"]
        self.assertEqual(recent_data["total"], 1)
        self.assertEqual(recent_data["items"][0]["admin_name"], "Priya Admin")
        self.assertEqual(recent_data["items"][0]["action"], "campaign_status_updated")

        search_resp = await self.client.get(
            "/api/v1/admin/audit-logs?search=NovaGrid_NoMatch", headers=headers
        )
        self.assertEqual(search_resp.status_code, 200)
        self.assertEqual(search_resp.json()["data"]["total"], 0)

        match_resp = await self.client.get(
            "/api/v1/admin/audit-logs?search=campaign_status", headers=headers
        )
        self.assertEqual(match_resp.status_code, 200)
        self.assertEqual(match_resp.json()["data"]["total"], 1)

    async def test_03_dashboard_summary_returns_503_on_database_error(self) -> None:
        _, admin_token = await self._seed_admin()
        headers = {"Authorization": f"Bearer {admin_token}"}
        with patch(
            "services.admin_service.aggregate_users_summary",
            side_effect=ConnectionFailure("simulated outage"),
        ):
            resp = await self.client.get("/api/v1/admin/dashboard/summary", headers=headers)
        self.assertEqual(resp.status_code, 503)


if __name__ == "__main__":
    unittest.main()
