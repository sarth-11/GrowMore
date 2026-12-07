import sys
import unittest
from datetime import datetime, timedelta, timezone
from decimal import Decimal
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
from utils.jwt import create_access_token
from utils.password import hash_password


class InvestmentAndAifAllocationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self._orig_db_name = settings.DB_NAME
        settings.DB_NAME = "growmore_test_investment_aif"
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

    async def _seed_user(
        self, email: str, name: str, role: str, kyc_status: str = "approved"
    ) -> tuple[ObjectId, str]:
        db = get_db()
        now = datetime.now(timezone.utc)
        res = await db.users.insert_one(
            {
                "name": name,
                "email": email,
                "password_hash": hash_password("Pass@123"),
                "role": role,
                "email_verified": True,
                "kyc_status": kyc_status,
                "investor_type": "individual" if role == "investor" else None,
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
        )
        if role == "investor" and kyc_status == "approved":
            await db.investor_profiles.insert_one(
                {
                    "user_id": res.inserted_id,
                    "full_name": name,
                    "investor_type": "individual",
                    "verification_status": "Approved",
                    "completed": True,
                    "created_at": now,
                    "updated_at": now,
                }
            )
        token = create_access_token(str(res.inserted_id), role=role)
        return res.inserted_id, token

    async def test_1_full_investment_and_aif_share_allocation_lifecycle(self) -> None:
        founder_id, founder_token = await self._seed_user(
            "founder@growmore.in", "Asha Founder", "founder"
        )
        other_founder_id, other_founder_token = await self._seed_user(
            "other@growmore.in", "Other Founder", "founder"
        )
        db = get_db()
        await db.startups.insert_one(
            startup_document(
                str(founder_id),
                {
                    "brand_name": "NovaGrid Energy",
                    "legal_name": "NovaGrid Energy Pvt Ltd",
                    "sector": "Cleantech",
                    "stage": "Early Revenue",
                },
            )
        )

        # Launch campaign matching exact Section 6 example math:
        # Existing Shares = 100,000 | Pre-Money = 4 Cr | Goal = 1 Cr | Equity = 20%
        deadline = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
        camp_resp = await self.client.post(
            "/api/v1/founder/campaigns",
            headers={"Authorization": f"Bearer {founder_token}"},
            json={
                "target_amount": 10000000,
                "equity_offered": 20.0,
                "min_investment": 100000,
                "max_investment": 7000000,
                "existing_shares": 100000,
                "pre_money_valuation": 40000000,
                "deadline": deadline,
            },
        )
        self.assertEqual(camp_resp.status_code, 201, camp_resp.text)
        campaign = camp_resp.json()["data"]
        camp_id = campaign["_id"]
        self.assertEqual(campaign["pre_money_valuation"], 40000000.0)
        self.assertEqual(campaign["post_money_valuation"], 50000000.0)

        # Seed 4 investors: 3 pay & confirm, 1 leaves Pending_Redirect (must be excluded)
        _, inv_a_token = await self._seed_user("inva@growmore.in", "Investor A", "investor")
        _, inv_b_token = await self._seed_user("invb@growmore.in", "Investor B", "investor")
        _, inv_c_token = await self._seed_user("invc@growmore.in", "Investor C", "investor")
        _, inv_pending_token = await self._seed_user(
            "invp@growmore.in", "Investor Pending", "investor"
        )

        # Investor A: 10L | Investor B: 30L | Investor C: 60L (Total eligible = 1 Cr)
        commit_ids: list[tuple[str, str]] = []
        for tok, amt in [
            (inv_a_token, 1000000),
            (inv_b_token, 3000000),
            (inv_c_token, 6000000),
        ]:
            c_res = await self.client.post(
                "/api/v1/investor/commit",
                headers={"Authorization": f"Bearer {tok}"},
                json={"campaign_id": camp_id, "amount": amt},
            )
            self.assertEqual(c_res.status_code, 201, c_res.text)
            c_data = c_res.json()["data"]
            self.assertEqual(c_data["status"], "Pending_Redirect")
            self.assertEqual(c_data["payment_status"], "Payment_Pending")
            commit_ids.append((tok, c_data["_id"]))

        # Confirm simulated payments for A, B, C
        for tok, cid in commit_ids:
            conf = await self.client.post(
                f"/api/v1/investor/commitments/{cid}/confirm-payment",
                headers={"Authorization": f"Bearer {tok}"},
            )
            self.assertEqual(conf.status_code, 200, conf.text)
            self.assertEqual(conf.json()["data"]["status"], "Sent_to_Merchant_Banker")
            self.assertEqual(
                conf.json()["data"]["eligibility_status"], "Eligible_For_Allocation"
            )

        # Rule check: cannot allocate while campaign is still active
        premature = await self.client.post(
            f"/api/v1/founder/campaigns/{camp_id}/aif-allocate",
            headers={"Authorization": f"Bearer {founder_token}"},
            json={},
        )
        self.assertEqual(premature.status_code, 400)
        self.assertIn("Close the campaign", premature.text)

        # Rule check: another founder cannot close or allocate this campaign
        forbid_close = await self.client.patch(
            f"/api/v1/founder/campaigns/{camp_id}/close",
            headers={"Authorization": f"Bearer {other_founder_token}"},
        )
        self.assertEqual(forbid_close.status_code, 403)

        # Founder closes campaign -> Allocation Pending (does NOT auto-allocate)
        close_resp = await self.client.patch(
            f"/api/v1/founder/campaigns/{camp_id}/close",
            headers={"Authorization": f"Bearer {founder_token}"},
        )
        self.assertEqual(close_resp.status_code, 200, close_resp.text)
        self.assertEqual(close_resp.json()["data"]["status"], "closed")
        self.assertEqual(close_resp.json()["data"]["allocation_status"], "allocation_pending")

        # Also verify unconfirmed / closed campaign rejects new investor commitments
        rejected_after_close = await self.client.post(
            "/api/v1/investor/commit",
            headers={"Authorization": f"Bearer {inv_pending_token}"},
            json={"campaign_id": camp_id, "amount": 500000},
        )
        self.assertEqual(rejected_after_close.status_code, 400)

        # Insert an unconfirmed Pending_Redirect commitment to verify exclusion
        await db.investment_commitments.insert_one(
            {
                "investor_id": ObjectId(),
                "campaign_id": ObjectId(camp_id),
                "amount_committed": 500000,
                "status": "Pending_Redirect",
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }
        )

        # Founder previews AIF allocation
        preview_resp = await self.client.get(
            f"/api/v1/founder/campaigns/{camp_id}/aif-preview",
            headers={"Authorization": f"Bearer {founder_token}"},
        )
        self.assertEqual(preview_resp.status_code, 200, preview_resp.text)
        preview = preview_resp.json()["data"]
        self.assertEqual(preview["total_eligible_investment"], 10000000.0)
        self.assertEqual(preview["total_new_shares"], 25000)
        self.assertEqual(preview["total_post_investment_shares"], 125000)
        self.assertEqual(len(preview["eligible_investors"]), 3)
        self.assertEqual(len(preview["excluded_commitments"]), 1)

        shares_by_name = {
            r["investor_name"]: (r["shares"], r["equity_pct"])
            for r in preview["eligible_investors"]
        }
        self.assertEqual(shares_by_name["Investor A"], (2500, 2.0))
        self.assertEqual(shares_by_name["Investor B"], (7500, 6.0))
        self.assertEqual(shares_by_name["Investor C"], (15000, 12.0))

        # Founder confirms share allocation
        alloc_resp = await self.client.post(
            f"/api/v1/founder/campaigns/{camp_id}/aif-allocate",
            headers={"Authorization": f"Bearer {founder_token}"},
            json={},
        )
        self.assertEqual(alloc_resp.status_code, 201, alloc_resp.text)
        alloc_data = alloc_resp.json()["data"]
        self.assertEqual(alloc_data["allocation_status"], "allocated")

        # Duplicate allocation blocked
        dup_alloc = await self.client.post(
            f"/api/v1/founder/campaigns/{camp_id}/aif-allocate",
            headers={"Authorization": f"Bearer {founder_token}"},
            json={},
        )
        self.assertEqual(dup_alloc.status_code, 400)

        # Investor A portfolio now shows 2,500 allocated shares & 2.0% equity
        port_resp = await self.client.get(
            "/api/v1/investor/portfolio",
            headers={"Authorization": f"Bearer {inv_a_token}"},
        )
        self.assertEqual(port_resp.status_code, 200)
        port_items = port_resp.json()["data"]
        self.assertEqual(len(port_items), 1)
        self.assertEqual(port_items[0]["status"], "Allocated")
        self.assertEqual(port_items[0]["allocated_shares"], 2500)
        self.assertEqual(port_items[0]["shares_allocated"], 2500)
        self.assertEqual(port_items[0]["equity_allocated"], 2.0)

        # Verify MongoDB single source of truth on commitment document
        stored_comm = await db.investment_commitments.find_one(
            {"_id": ObjectId(port_items[0]["_id"])}
        )
        self.assertIsNotNone(stored_comm)
        self.assertEqual(stored_comm["status"], "Allocated")
        self.assertEqual(stored_comm["allocated_shares"], 2500)
        self.assertEqual(stored_comm["shares_allocated"], 2500)
        self.assertIsNotNone(stored_comm.get("updated_at"))

        # Investor Startup Holdings endpoint returns summed allocated_shares & latest_status="Allocated"
        holdings_resp = await self.client.get(
            "/api/v1/investor/holdings",
            headers={"Authorization": f"Bearer {inv_a_token}"},
        )
        self.assertEqual(holdings_resp.status_code, 200)
        holdings = holdings_resp.json()["data"]
        self.assertEqual(len(holdings), 1)
        self.assertEqual(holdings[0]["allocated_shares"], 2500)
        self.assertEqual(holdings[0]["total_allocated_shares"], 2500)
        self.assertEqual(holdings[0]["latest_status"], "Allocated")
        self.assertEqual(holdings[0]["total_committed"], 1000000.0)
        self.assertEqual(holdings[0]["equity_share"], 2.0)

    async def test_2_investment_validations_and_share_remainder_reconciliation(self) -> None:
        founder_id, founder_token = await self._seed_user(
            "f2@growmore.in", "Founder Two", "founder"
        )
        db = get_db()
        await db.startups.insert_one(
            startup_document(str(founder_id), {"brand_name": "Precise Fintech"})
        )

        # Create campaign with pre_money=30,00,000, existing_shares=100,000, goal=10,00,000
        # 3 equal investors of 1,00,000 each -> total_eligible = 3,00,000
        # New shares = floor(100,000 * 3,00,000 / 30,00,000) = 10,000
        # 10,000 / 3 = 3,333.333... -> reconciled must sum strictly to 10,000!
        deadline = (datetime.now(timezone.utc) + timedelta(days=20)).isoformat()
        c_resp = await self.client.post(
            "/api/v1/founder/campaigns",
            headers={"Authorization": f"Bearer {founder_token}"},
            json={
                "target_amount": 1000000,
                "equity_offered": 25.0,
                "min_investment": 50000,
                "max_investment": 200000,
                "existing_shares": 100000,
                "pre_money_valuation": 3000000,
                "deadline": deadline,
            },
        )
        self.assertEqual(c_resp.status_code, 201, c_resp.text)
        camp_id = c_resp.json()["data"]["_id"]

        inv_tokens = []
        for idx in range(3):
            _, tok = await self._seed_user(
                f"eqinv{idx}@growmore.in", f"Equal Investor {idx}", "investor"
            )
            inv_tokens.append(tok)

        # Min/max validations
        below_min = await self.client.post(
            "/api/v1/investor/commit",
            headers={"Authorization": f"Bearer {inv_tokens[0]}"},
            json={"campaign_id": camp_id, "amount": 10000},
        )
        self.assertEqual(below_min.status_code, 400)

        above_max = await self.client.post(
            "/api/v1/investor/commit",
            headers={"Authorization": f"Bearer {inv_tokens[0]}"},
            json={"campaign_id": camp_id, "amount": 500000},
        )
        self.assertEqual(above_max.status_code, 400)

        # All 3 commit 1,00,000 & confirm payment
        for tok in inv_tokens:
            r = await self.client.post(
                "/api/v1/investor/commit",
                headers={"Authorization": f"Bearer {tok}"},
                json={"campaign_id": camp_id, "amount": 100000},
            )
            self.assertEqual(r.status_code, 201, r.text)
            cid = r.json()["data"]["_id"]
            p = await self.client.post(
                f"/api/v1/investor/commitments/{cid}/confirm-payment",
                headers={"Authorization": f"Bearer {tok}"},
            )
            self.assertEqual(p.status_code, 200, p.text)

        await self.client.patch(
            f"/api/v1/founder/campaigns/{camp_id}/close",
            headers={"Authorization": f"Bearer {founder_token}"},
        )
        alloc = await self.client.post(
            f"/api/v1/founder/campaigns/{camp_id}/aif-allocate",
            headers={"Authorization": f"Bearer {founder_token}"},
            json={},
        )
        self.assertEqual(alloc.status_code, 201, alloc.text)
        data = alloc.json()["data"]
        rows = data["eligible_investors"]
        total_shares = sum(r["shares"] for r in rows)
        total_equity = sum(Decimal(str(r["equity_pct"])) for r in rows)

        self.assertEqual(total_shares, data["total_new_shares"])
        self.assertEqual(total_shares, 10000)
        self.assertLessEqual(total_equity, Decimal("25.0000"))
