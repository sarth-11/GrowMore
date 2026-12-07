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
from models.admin_model import admin_document
from models.startup import startup_document
from repositories.admin_repository import ensure_admin_indexes
from utils.jwt import create_access_token
from utils.password import hash_password


class FounderCampaignEditingTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self._orig_db_name = settings.DB_NAME
        settings.DB_NAME = "growmore_test_campaign_editing"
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

    async def _seed_admin(self) -> str:
        db = get_db()
        doc = admin_document(
            full_name="Admin Editor",
            email="adminedit@growmore.in",
            password_hash=hash_password("Admin@1234"),
            role="admin",
        )
        res = await db.admins.insert_one(doc)
        return create_access_token(str(res.inserted_id), role="admin")

    async def _seed_founder(self, email: str, name: str) -> tuple[ObjectId, str]:
        db = get_db()
        now = datetime.now(timezone.utc)
        res = await db.users.insert_one(
            {
                "name": name,
                "email": email,
                "password_hash": hash_password("Pass@123"),
                "role": "founder",
                "email_verified": True,
                "kyc_status": "approved",
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
        )
        return res.inserted_id, create_access_token(str(res.inserted_id), role="founder")

    async def test_1_draft_and_pending_review_edits_and_permissions(self) -> None:
        f1_id, f1_tok = await self._seed_founder("f1edit@gm.in", "Founder One")
        _, f2_tok = await self._seed_founder("f2edit@gm.in", "Founder Two")
        db = get_db()
        s_res = await db.startups.insert_one(
            startup_document(str(f1_id), {"brand_name": "EditCorp AI"})
        )

        # Seed a Draft campaign
        now = datetime.now(timezone.utc)
        draft_camp = await db.campaigns.insert_one(
            {
                "startup_id": s_res.inserted_id,
                "founder_id": f1_id,
                "title": "Draft Round",
                "description": "Initial draft",
                "funding_goal": 500000,
                "target_amount": 500000,
                "equity_offered": 10.0,
                "minimum_investment": 10000,
                "start_date": now,
                "end_date": now + timedelta(days=30),
                "status": "draft",
                "verification_status": "pending_review",
                "created_at": now,
                "updated_at": now,
            }
        )
        draft_id = str(draft_camp.inserted_id)

        # Test 1: Founder can edit all fields in Draft
        r1 = await self.client.put(
            f"/api/v1/founder/campaigns/{draft_id}",
            headers={"Authorization": f"Bearer {f1_tok}"},
            json={
                "title": "Updated Draft Title",
                "target_amount": 800000,
                "equity_offered": 12.0,
                "problem_statement": "Manual workflows slow teams down",
            },
        )
        self.assertEqual(r1.status_code, 200, r1.text)
        self.assertEqual(r1.json()["data"]["title"], "Updated Draft Title")
        self.assertEqual(r1.json()["data"]["funding_goal"], 800000.0)
        self.assertFalse(r1.json()["data"]["has_pending_revision"])

        # Test 2: Pending review campaign (or rejected) edits directly & resets verification to pending_review
        await db.campaigns.update_one(
            {"_id": draft_camp.inserted_id},
            {"$set": {"status": "live", "verification_status": "rejected", "review_reason": "Clarify target"}},
        )
        r2 = await self.client.put(
            f"/api/v1/founder/campaigns/{draft_id}",
            headers={"Authorization": f"Bearer {f1_tok}"},
            json={"target_amount": 750000, "title": "Resubmitted Round"},
        )
        self.assertEqual(r2.status_code, 200, r2.text)
        self.assertEqual(r2.json()["data"]["verification_status"], "pending_review")
        self.assertIsNone(r2.json()["data"]["review_reason"])

        # Test 5: Another founder CANNOT edit this campaign
        r_other = await self.client.put(
            f"/api/v1/founder/campaigns/{draft_id}",
            headers={"Authorization": f"Bearer {f2_tok}"},
            json={"title": "Hijack"},
        )
        self.assertEqual(r_other.status_code, 403)

    async def test_2_active_critical_revision_and_readonly_states(self) -> None:
        admin_tok = await self._seed_admin()
        f_id, f_tok = await self._seed_founder("factive@gm.in", "Active Founder")
        db = get_db()
        s_res = await db.startups.insert_one(
            startup_document(str(f_id), {"brand_name": "ApprovedTech"})
        )

        # Create & approve an active campaign + record existing commitment
        now = datetime.now(timezone.utc)
        c_res = await db.campaigns.insert_one(
            {
                "startup_id": s_res.inserted_id,
                "founder_id": f_id,
                "title": "Approved Series Seed",
                "description": "Original story",
                "funding_goal": 1000000,
                "target_amount": 1000000,
                "amount_raised": 50000,
                "equity_offered": 10.0,
                "minimum_investment": 10000,
                "start_date": now,
                "end_date": now + timedelta(days=30),
                "status": "live",
                "verification_status": "approved",
                "created_at": now,
                "updated_at": now,
            }
        )
        camp_id = str(c_res.inserted_id)
        cmt_res = await db.investment_commitments.insert_one(
            {
                "investor_id": ObjectId(),
                "campaign_id": c_res.inserted_id,
                "startup_id": s_res.inserted_id,
                "amount_committed": 50000,
                "status": "Sent_to_Merchant_Banker",
                "created_at": now,
                "updated_at": now,
            }
        )

        # Test 3 & 4: Active approved campaign -> description updates directly, financial term saves as pending_revision
        r_active = await self.client.put(
            f"/api/v1/founder/campaigns/{camp_id}",
            headers={"Authorization": f"Bearer {f_tok}"},
            json={
                "description": "Updated non-critical product story",
                "target_amount": 1500000,
                "equity_offered": 15.0,
            },
        )
        self.assertEqual(r_active.status_code, 200, r_active.text)
        data = r_active.json()["data"]
        self.assertEqual(data["description"], "Updated non-critical product story")
        # Live financial terms MUST remain preserved until admin approves revision!
        self.assertEqual(data["funding_goal"], 1000000.0)
        self.assertEqual(data["equity_offered"], 10.0)
        self.assertTrue(data["has_pending_revision"])
        self.assertEqual(data["pending_revision"]["status"], "pending_review")

        # Existing investment commitment & IDs remain completely intact
        cmt_check = await db.investment_commitments.find_one({"_id": cmt_res.inserted_id})
        self.assertEqual(cmt_check["amount_committed"], 50000)

        # Admin approves the revision -> proposed financial terms become effective
        adm_rev = await self.client.post(
            f"/api/v1/admin/campaigns/{camp_id}/revision/review",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={"decision": "approve", "reason": "Verified expanded roadmap"},
        )
        self.assertEqual(adm_rev.status_code, 200, adm_rev.text)
        self.assertEqual(adm_rev.json()["data"]["fundraising_information"]["funding_target"], 1500000.0)
        self.assertEqual(adm_rev.json()["data"]["fundraising_information"]["equity_offered"], 15.0)
        self.assertFalse(adm_rev.json()["data"]["has_pending_revision"])

        # Test 6 & 7: Closed and Allocated campaigns are read-only
        await db.campaigns.update_one({"_id": c_res.inserted_id}, {"$set": {"status": "closed"}})
        r_closed = await self.client.put(
            f"/api/v1/founder/campaigns/{camp_id}",
            headers={"Authorization": f"Bearer {f_tok}"},
            json={"title": "Should Fail"},
        )
        self.assertEqual(r_closed.status_code, 400)

        await db.campaigns.update_one({"_id": c_res.inserted_id}, {"$set": {"status": "allocated"}})
        r_alloc = await self.client.put(
            f"/api/v1/founder/campaigns/{camp_id}",
            headers={"Authorization": f"Bearer {f_tok}"},
            json={"title": "Should Also Fail"},
        )
        self.assertEqual(r_alloc.status_code, 400)
