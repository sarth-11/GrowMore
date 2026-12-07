import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
from bson import ObjectId

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config.database import close_db, connect_db, get_client, get_db
from config.settings import settings
from main import app
from models.startup import startup_document
from services import campaign_service, founder_service
from utils.jwt import create_access_token
from utils.password import hash_password


class FounderCampaignFlowTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self._orig_db_name = settings.DB_NAME
        settings.DB_NAME = "growmore_test_founder_campaign_flow"
        await close_db()
        await connect_db()
        await get_client().drop_database(settings.DB_NAME)
        await connect_db()
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        )

    async def asyncTearDown(self) -> None:
        await self.client.aclose()
        await get_client().drop_database(settings.DB_NAME)
        await close_db()
        settings.DB_NAME = self._orig_db_name

    async def _seed_founder(self, email: str, name: str) -> tuple[ObjectId, str]:
        db = get_db()
        now = datetime.now(timezone.utc)
        res = await db.users.insert_one(
            {
                "name": name,
                "email": email,
                "password_hash": hash_password("Secret@123"),
                "role": "founder",
                "email_verified": True,
                "kyc_status": "approved",
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
        )
        token = create_access_token(str(res.inserted_id), role="founder")
        return res.inserted_id, token

    async def test_1_registered_founder_objectid_startup_launches_campaign(self) -> None:
        founder_id, token = await self._seed_founder("nexus@example.com", "Nexus Founder")
        db = get_db()
        s_doc = startup_document(
            str(founder_id),
            {
                "brand_name": "Nexus Med",
                "legal_name": "Nexus Med Robotics PVT LTD",
                "sector": "Deeptech",
                "stage": "MVP",
                "company_type": "Private Limited",
                "city": "Surat",
            },
        )
        s_res = await db.startups.insert_one(s_doc)

        future_deadline = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
        resp = await self.client.post(
            "/api/v1/founder/campaigns",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "target_amount": 500000,
                "equity_offered": 5.0,
                "min_investment": 10000,
                "deadline": future_deadline,
                "company_name": "Spoofed Wrong Name",
            },
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        payload = resp.json()["data"]
        self.assertEqual(payload["startup_id"], str(s_res.inserted_id))
        self.assertEqual(payload["founder_id"], str(founder_id))
        self.assertEqual(payload["startup"]["brand_name"], "Nexus Med")
        self.assertEqual(payload["company_name"], "Nexus Med")
        self.assertNotIn("Spoofed", payload["title"])

    async def test_2_founder_without_startup_gets_400(self) -> None:
        _, token = await self._seed_founder("nostartup@example.com", "No Startup")
        future_deadline = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
        resp = await self.client.post(
            "/api/v1/founder/campaigns",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "target_amount": 500000,
                "equity_offered": 5.0,
                "min_investment": 10000,
                "deadline": future_deadline,
            },
        )
        self.assertEqual(resp.status_code, 400, resp.text)
        self.assertIn("Register your startup", resp.text)

    async def test_3_founder_cannot_launch_using_other_founders_startup(self) -> None:
        founder_a, _ = await self._seed_founder("owner@example.com", "Owner A")
        founder_b, _ = await self._seed_founder("attacker@example.com", "Founder B")
        db = get_db()
        s_res = await db.startups.insert_one(
            startup_document(str(founder_a), {"brand_name": "Owner Startup"})
        )

        with self.assertRaises(ValueError) as ctx:
            await campaign_service.launch_campaign(
                str(founder_b),
                str(s_res.inserted_id),
                {
                    "target_amount": 500000,
                    "equity_offered": 5.0,
                    "min_investment": 10000,
                    "deadline": datetime.now(timezone.utc) + timedelta(days=30),
                },
            )
        self.assertIn("not authorized", str(ctx.exception).lower())

    async def test_4_multiple_campaigns_reference_same_startup_id(self) -> None:
        founder_id, token = await self._seed_founder("multi@example.com", "Multi Founder")
        db = get_db()
        # Legacy style `user_id` ObjectId startup record
        s_res = await db.startups.insert_one(
            {
                "user_id": founder_id,
                "brand_name": "Krishi Setu",
                "legal_name": "Krishi Setu Agritech LLP",
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }
        )

        future_deadline = (datetime.now(timezone.utc) + timedelta(days=45)).isoformat()
        for amount in (250000, 750000):
            resp = await self.client.post(
                "/api/v1/founder/campaigns",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "target_amount": amount,
                    "equity_offered": 4.0,
                    "min_investment": 10000,
                    "deadline": future_deadline,
                },
            )
            self.assertEqual(resp.status_code, 201, resp.text)
            self.assertEqual(resp.json()["data"]["startup_id"], str(s_res.inserted_id))

        founder_campaigns_resp = await self.client.get(
            "/api/v1/founder/campaigns",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(founder_campaigns_resp.status_code, 200)
        items = founder_campaigns_resp.json()["data"]
        self.assertEqual(len(items), 2)
        self.assertTrue(all(c["startup_id"] == str(s_res.inserted_id) for c in items))

    async def test_5_and_6_campaign_listing_and_commitments_preserved(self) -> None:
        founder_id, token = await self._seed_founder("solar@example.com", "Solar Founder")
        db = get_db()
        now = datetime.now(timezone.utc)
        s_res = await db.startups.insert_one(
            {
                "founder_id": str(founder_id),
                "brand_name": "Solar Sakhi",
                "legal_name": "Solar Sakhi Pvt Ltd",
                "created_at": now,
                "updated_at": now,
            }
        )
        # Seed a legacy campaign + existing commitment
        legacy_camp = await db.campaigns.insert_one(
            {
                "startup_id": s_res.inserted_id,
                "created_by_user_id": founder_id,
                "product_name": "Train 50 solar technicians",
                "pitch_story": "Rural solar training round",
                "funding_goal": 500000,
                "amount_raised": 35000,
                "equity_offered": 4,
                "minimum_investment": 5000,
                "start_date": now,
                "end_date": now + timedelta(days=20),
                "status": "Active",
                "created_at": now,
                "updated_at": now,
            }
        )
        await db.commitments.insert_one(
            {
                "investor_id": ObjectId(),
                "campaign_id": legacy_camp.inserted_id,
                "amount_committed": 35000,
                "equity_expected": 0.28,
                "aif_reference": "AIF-GM-SOLAR1",
                "status": "sent_to_merchant_banker",
                "commitment_date": now,
                "created_at": now,
                "updated_at": now,
            }
        )

        # Listing should serialize legacy campaign + startup brand_name
        list_resp = await self.client.get("/api/v1/campaigns")
        self.assertEqual(list_resp.status_code, 200, list_resp.text)
        listed = list_resp.json()["data"]
        self.assertEqual(len(listed), 1)
        self.assertEqual(listed[0]["startup"]["brand_name"], "Solar Sakhi")
        self.assertEqual(listed[0]["company_name"], "Solar Sakhi")

        # Existing commitments preserved and queryable
        cmts_resp = await self.client.get(
            "/api/v1/founder/commitments",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(cmts_resp.status_code, 200, cmts_resp.text)
        cmts = cmts_resp.json()["data"]
        self.assertEqual(len(cmts), 1)
        self.assertEqual(cmts[0]["aif_reference"], "AIF-GM-SOLAR1")
