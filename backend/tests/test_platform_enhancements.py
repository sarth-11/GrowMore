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
from models.admin_model import admin_document
from models.startup import startup_document
from repositories.admin_repository import ensure_admin_indexes
from services import payment_service
from utils.jwt import create_access_token
from utils.password import hash_password

SAMPLE_PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


class PlatformEnhancementsIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self._orig_db_name = settings.DB_NAME
        settings.DB_NAME = "growmore_test_platform_enhancements"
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

    async def _seed_admin(self) -> tuple[ObjectId, str]:
        db = get_db()
        doc = admin_document(
            full_name="Lead Platform Admin",
            email="leadadmin@growmore.in",
            password_hash=hash_password("Admin@1234"),
            role="admin",
        )
        res = await db.admins.insert_one(doc)
        token = create_access_token(str(res.inserted_id), role="admin")
        return res.inserted_id, token

    async def _seed_user(self, email: str, name: str, role: str) -> tuple[ObjectId, str]:
        db = get_db()
        now = datetime.now(timezone.utc)
        res = await db.users.insert_one(
            {
                "name": name,
                "email": email,
                "password_hash": hash_password("Pass@123"),
                "role": role,
                "email_verified": True,
                "kyc_status": "approved",
                "investor_type": "individual" if role == "investor" else None,
                "is_active": True,
                "created_at": now,
                "updated_at": now,
            }
        )
        if role == "investor":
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
        return res.inserted_id, create_access_token(str(res.inserted_id), role=role)

    async def test_1_admin_campaign_review_edits_and_audit(self) -> None:
        _, admin_token = await self._seed_admin()
        founder_id, founder_token = await self._seed_user("fcamp@gm.in", "Founder One", "founder")
        db = get_db()
        await db.startups.insert_one(
            startup_document(
                str(founder_id),
                {
                    "brand_name": "MedTech Pulse",
                    "legal_name": "MedTech Pulse Pvt Ltd",
                    "sector": "Healthtech",
                    "stage": "MVP",
                },
            )
        )

        camp_resp = await self.client.post(
            "/api/v1/founder/campaigns",
            headers={"Authorization": f"Bearer {founder_token}"},
            json={
                "target_amount": 1000000,
                "equity_offered": 10.0,
                "min_investment": 25000,
                "title": "MedTech Diagnostics Expansion",
                "description": "Portable ultrasound devices",
                "deadline": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
            },
        )
        self.assertEqual(camp_resp.status_code, 201)
        camp_id = camp_resp.json()["data"]["_id"]

        # Admin lists all campaigns
        list_resp = await self.client.get(
            "/api/v1/admin/campaigns",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(list_resp.status_code, 200)
        self.assertEqual(list_resp.json()["data"]["total"], 1)
        self.assertEqual(list_resp.json()["data"]["items"][0]["company_name"], "MedTech Pulse")

        # Admin views detailed campaign sections
        det_resp = await self.client.get(
            f"/api/v1/admin/campaigns/{camp_id}",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(det_resp.status_code, 200)
        det = det_resp.json()["data"]
        self.assertIn("company_information", det)
        self.assertIn("business_information", det)
        self.assertIn("fundraising_information", det)
        self.assertIn("supporting_documents", det)

        # Admin rejects with mandatory reason, then approves
        rej_resp = await self.client.post(
            f"/api/v1/admin/campaigns/{camp_id}/review",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"decision": "reject", "reason": "Clarify unit economics"},
        )
        self.assertEqual(rej_resp.status_code, 200)
        self.assertEqual(rej_resp.json()["data"]["verification_status"], "rejected")

        app_resp = await self.client.post(
            f"/api/v1/admin/campaigns/{camp_id}/review",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"decision": "approve", "reason": "Verified projections"},
        )
        self.assertEqual(app_resp.status_code, 200)
        self.assertEqual(app_resp.json()["data"]["verification_status"], "approved")

        # Admin edits permitted field with reason -> recorded in audit_history
        edit_resp = await self.client.patch(
            f"/api/v1/admin/campaigns/{camp_id}/edit",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={
                "funding_goal": 1200000,
                "reason": "Typo fix requested by compliance",
            },
        )
        self.assertEqual(edit_resp.status_code, 200)
        edited = edit_resp.json()["data"]
        self.assertEqual(edited["fundraising_information"]["funding_target"], 1200000.0)
        actions = [a["action"] for a in edited["audit_history"]]
        self.assertIn("EDIT_CAMPAIGN_FIELD", actions)
        self.assertIn("REVIEW_CAMPAIGN", actions)

    async def test_2_centralized_documents_rbac_and_history(self) -> None:
        _, admin_token = await self._seed_admin()
        founder_a, f_a_tok = await self._seed_user("fa@gm.in", "Founder A", "founder")
        founder_b, f_b_tok = await self._seed_user("fb@gm.in", "Founder B", "founder")
        inv_id, inv_tok = await self._seed_user("inv@gm.in", "Investor One", "investor")

        db = get_db()
        s_a = await db.startups.insert_one(
            startup_document(str(founder_a), {"brand_name": "Alpha Bio"})
        )
        s_b = await db.startups.insert_one(
            startup_document(str(founder_b), {"brand_name": "Beta Retail"})
        )

        # Create active campaign for Alpha Bio and mark a successful investment from inv_id
        camp_a = await db.campaigns.insert_one(
            {
                "startup_id": s_a.inserted_id,
                "founder_id": founder_a,
                "title": "Alpha Round",
                "funding_goal": 1000000,
                "amount_raised": 100000,
                "equity_offered": 10,
                "minimum_investment": 10000,
                "start_date": datetime.now(timezone.utc),
                "end_date": datetime.now(timezone.utc) + timedelta(days=30),
                "status": "live",
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }
        )
        await db.investment_commitments.insert_one(
            {
                "investor_id": inv_id,
                "campaign_id": camp_a.inserted_id,
                "startup_id": s_a.inserted_id,
                "amount_committed": 100000,
                "status": "Sent_to_Merchant_Banker",
                "payment_status": "Payment_Successful",
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }
        )

        # Founder A uploads KYC category -> rejected cleanly
        kyc_block = await self.client.post(
            "/api/v1/founder/documents",
            headers={"Authorization": f"Bearer {f_a_tok}"},
            data={
                "document_name": "Aadhaar",
                "document_type": "Aadhaar",
                "document_category": "KYC_DOCUMENTS",
                "visibility": "Public",
            },
            files={"file": ("aadhaar.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
        )
        self.assertEqual(kyc_block.status_code, 400)

        # Founder A uploads Pitch Deck (Investor_Only) + Legal doc (Founder_Only)
        up1 = await self.client.post(
            "/api/v1/founder/documents",
            headers={"Authorization": f"Bearer {f_a_tok}"},
            data={
                "document_name": "Alpha Pitch Deck",
                "document_type": "Pitch Deck",
                "document_category": "BUSINESS_DOCUMENTS",
                "visibility": "Investor_Only",
            },
            files={"file": ("deck.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
        )
        self.assertEqual(up1.status_code, 201, up1.text)
        doc_deck_id = up1.json()["data"]["document_id"]

        up2 = await self.client.post(
            "/api/v1/founder/documents",
            headers={"Authorization": f"Bearer {f_a_tok}"},
            data={
                "document_name": "Founder Private Legal Pact",
                "document_type": "Founders Agreement",
                "document_category": "LEGAL_DOCUMENTS",
                "visibility": "Founder_Only",
            },
            files={"file": ("pact.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
        )
        self.assertEqual(up2.status_code, 201)
        doc_private_id = up2.json()["data"]["document_id"]

        # Founder B uploads Beta Retail doc
        up_b = await self.client.post(
            "/api/v1/founder/documents",
            headers={"Authorization": f"Bearer {f_b_tok}"},
            data={
                "document_name": "Beta Financials",
                "document_type": "Financial Statements",
                "document_category": "FINANCIAL_DOCUMENTS",
                "visibility": "Investor_Only",
            },
            files={"file": ("beta.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
        )
        self.assertEqual(up_b.status_code, 201)
        doc_beta_id = up_b.json()["data"]["document_id"]

        # Investor should see NOTHING before verification
        inv_docs_before = await self.client.get(
            "/api/v1/investor/documents",
            headers={"Authorization": f"Bearer {inv_tok}"},
        )
        self.assertEqual(inv_docs_before.status_code, 200)
        self.assertEqual(len(inv_docs_before.json()["data"]), 0)

        # Admin previews & rejects Pitch Deck first, then Founder A replaces -> history preserved -> Admin verifies all
        prev_adm = await self.client.get(
            f"/api/v1/admin/documents/{doc_deck_id}/preview",
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(prev_adm.status_code, 200)

        rej_doc = await self.client.post(
            f"/api/v1/admin/documents/{doc_deck_id}/review",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"decision": "reject", "reason": "Add Q3 traction slide"},
        )
        self.assertEqual(rej_doc.status_code, 200)
        self.assertEqual(rej_doc.json()["data"]["verification_status"], "rejected")

        rep_doc = await self.client.post(
            f"/api/v1/founder/documents/{doc_deck_id}/replace",
            headers={"Authorization": f"Bearer {f_a_tok}"},
            data={"document_name": "Alpha Pitch Deck v2"},
            files={"file": ("deck_v2.pdf", SAMPLE_PDF_BYTES, "application/pdf")},
        )
        self.assertEqual(rep_doc.status_code, 200)
        self.assertEqual(rep_doc.json()["data"]["version"], 2)
        self.assertEqual(len(rep_doc.json()["data"]["history"]), 1)

        # Admin verifies Alpha deck, Alpha private legal, and Beta financials
        for did in (doc_deck_id, doc_private_id, doc_beta_id):
            ver = await self.client.post(
                f"/api/v1/admin/documents/{did}/review",
                headers={"Authorization": f"Bearer {admin_token}"},
                json={"decision": "verify"},
            )
            self.assertEqual(ver.status_code, 200)

        # Investor gets ONLY Alpha Pitch Deck v2 (verified + Investor_Only + invested startup)
        inv_docs_after = await self.client.get(
            "/api/v1/investor/documents",
            headers={"Authorization": f"Bearer {inv_tok}"},
        )
        self.assertEqual(inv_docs_after.status_code, 200)
        items = inv_docs_after.json()["data"]
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["document_id"], doc_deck_id)

        # Investor cannot download Alpha Founder_Only doc or Beta unrelated doc
        forbid_priv = await self.client.get(
            f"/api/v1/investor/documents/{doc_private_id}/download",
            headers={"Authorization": f"Bearer {inv_tok}"},
        )
        self.assertEqual(forbid_priv.status_code, 403)

        forbid_beta = await self.client.get(
            f"/api/v1/investor/documents/{doc_beta_id}/download",
            headers={"Authorization": f"Bearer {inv_tok}"},
        )
        self.assertEqual(forbid_beta.status_code, 403)

    async def test_3_payment_outcomes_and_oversubscription_aif(self) -> None:
        founder_id, f_tok = await self._seed_user("fover@gm.in", "Over Founder", "founder")
        db = get_db()
        s_res = await db.startups.insert_one(
            startup_document(str(founder_id), {"brand_name": "HyperScale AI"})
        )

        # Seed oversubscribable campaign: Target = 1,00,000, Pre-money = 4,00,000, Existing shares = 1,00,000, Equity = 20%
        now = datetime.now(timezone.utc)
        camp_res = await db.campaigns.insert_one(
            {
                "startup_id": s_res.inserted_id,
                "founder_id": founder_id,
                "title": "HyperScale Seed",
                "funding_goal": 100000,
                "target_amount": 100000,
                "amount_raised": 0,
                "equity_offered": 20.0,
                "minimum_investment": 10000,
                "maximum_investment": 200000,
                "existing_shares": 100000,
                "pre_money_valuation": 400000,
                "allow_oversubscription": True,
                "start_date": now,
                "end_date": now + timedelta(days=20),
                "status": "live",
                "created_at": now,
                "updated_at": now,
            }
        )
        camp_id = str(camp_res.inserted_id)

        _, i1_tok = await self._seed_user("i1@gm.in", "Inv One", "investor")
        _, i2_tok = await self._seed_user("i2@gm.in", "Inv Two", "investor")
        _, i3_tok = await self._seed_user("i3_fail@gm.in", "Inv Fail", "investor")

        # Commit 1,20,000 (success), 80,000 (success), 50,000 (fail)
        r1 = await self.client.post(
            "/api/v1/investor/commit",
            headers={"Authorization": f"Bearer {i1_tok}"},
            json={"campaign_id": camp_id, "amount": 120000},
        )
        self.assertEqual(r1.status_code, 201)
        self.assertEqual(r1.json()["data"]["next_action"], "COMPLETE_SIMULATED_PAYMENT")
        self.assertIn("payment_order", r1.json()["data"])
        c1_id = r1.json()["data"]["_id"]

        r2 = await self.client.post(
            "/api/v1/investor/commit",
            headers={"Authorization": f"Bearer {i2_tok}"},
            json={"campaign_id": camp_id, "amount": 80000},
        )
        self.assertEqual(r2.status_code, 201)
        c2_id = r2.json()["data"]["_id"]

        r3 = await self.client.post(
            "/api/v1/investor/commit",
            headers={"Authorization": f"Bearer {i3_tok}"},
            json={"campaign_id": camp_id, "amount": 50000},
        )
        self.assertEqual(r3.status_code, 201)
        c3_id = r3.json()["data"]["_id"]

        # Arbitrary payment status tampering rejected by validator
        bad_outcome = await self.client.post(
            f"/api/v1/investor/commitments/{c1_id}/simulate-payment",
            headers={"Authorization": f"Bearer {i1_tok}"},
            json={"outcome": "hack_paid"},
        )
        self.assertEqual(bad_outcome.status_code, 422)

        # Simulate outcomes
        s1 = await self.client.post(
            f"/api/v1/investor/commitments/{c1_id}/simulate-payment",
            headers={"Authorization": f"Bearer {i1_tok}"},
            json={"outcome": "success"},
        )
        self.assertEqual(s1.status_code, 200)
        self.assertEqual(s1.json()["data"]["payment_status"], "Payment_Successful")

        s2 = await self.client.post(
            f"/api/v1/investor/commitments/{c2_id}/simulate-payment",
            headers={"Authorization": f"Bearer {i2_tok}"},
            json={"outcome": "success"},
        )
        self.assertEqual(s2.status_code, 200)

        # Cross-investor authorization check & duplicate payment block
        wrong_owner = await self.client.post(
            f"/api/v1/investor/commitments/{c1_id}/simulate-payment",
            headers={"Authorization": f"Bearer {i2_tok}"},
            json={"outcome": "success"},
        )
        self.assertEqual(wrong_owner.status_code, 404)

        dup_pay = await self.client.post(
            f"/api/v1/investor/commitments/{c1_id}/simulate-payment",
            headers={"Authorization": f"Bearer {i1_tok}"},
            json={"outcome": "success"},
        )
        self.assertEqual(dup_pay.status_code, 400)

        f3 = await self.client.post(
            f"/api/v1/investor/commitments/{c3_id}/simulate-payment",
            headers={"Authorization": f"Bearer {i3_tok}"},
            json={"outcome": "fail", "reason": "Insufficient simulated funds"},
        )
        self.assertEqual(f3.status_code, 200)
        self.assertEqual(f3.json()["data"]["status"], "Payment_Failed")

        # Reprocessing failed commitment blocked cleanly
        reprocess_fail = await self.client.post(
            f"/api/v1/investor/commitments/{c3_id}/simulate-payment",
            headers={"Authorization": f"Bearer {i3_tok}"},
            json={"outcome": "success"},
        )
        self.assertEqual(reprocess_fail.status_code, 400)

        # Investor portfolio reflects updated status cleanly
        port_res = await self.client.get(
            "/api/v1/investor/portfolio",
            headers={"Authorization": f"Bearer {i1_tok}"},
        )
        self.assertEqual(port_res.status_code, 200)
        port_items = [p for p in port_res.json()["data"] if p["_id"] == c1_id]
        self.assertEqual(len(port_items), 1)
        self.assertEqual(port_items[0]["payment_status"], "Payment_Successful")

        # Founder commitments dashboard reflects updated payment and eligibility statuses
        f_comm = await self.client.get(
            "/api/v1/founder/commitments",
            headers={"Authorization": f"Bearer {f_tok}"},
        )
        self.assertEqual(f_comm.status_code, 200)
        fc_map = {item["_id"]: item for item in f_comm.json()["data"]}
        self.assertEqual(fc_map[c1_id]["payment_status"], "Payment_Successful")
        self.assertEqual(fc_map[c1_id]["allocation_status"], "Eligible_For_Allocation")
        self.assertEqual(fc_map[c3_id]["payment_status"], "Payment_Failed")
        self.assertEqual(fc_map[c3_id]["allocation_status"], "ineligible")

        # Verify payment_service lookup
        verified_pay = await payment_service.verify_payment(
            payment_id=r1.json()["data"]["payment_id"]
        )
        self.assertEqual(verified_pay["payment_status"], "Payment_Successful")

        # Founder closes campaign -> opens AIF preview
        close_r = await self.client.patch(
            f"/api/v1/founder/campaigns/{camp_id}/close",
            headers={"Authorization": f"Bearer {f_tok}"},
        )
        self.assertEqual(close_r.status_code, 200)

        prev = await self.client.get(
            f"/api/v1/founder/campaigns/{camp_id}/aif-preview",
            headers={"Authorization": f"Bearer {f_tok}"},
        )
        self.assertEqual(prev.status_code, 200)
        pdata = prev.json()["data"]
        self.assertTrue(pdata["is_oversubscribed"])
        self.assertEqual(pdata["allocation_ratio"], 0.5)
        self.assertEqual(pdata["total_eligible_investment"], 200000.0)
        self.assertEqual(pdata["total_allocated_investment"], 100000.0)
        # New Shares = 100,000 * 100,000 / 400,000 = 25,000
        self.assertEqual(pdata["total_new_shares"], 25000)

        alloc_by_name = {r["investor_name"]: r for r in pdata["eligible_investors"]}
        self.assertEqual(alloc_by_name["Inv One"]["allocated_amount"], 60000.0)
        self.assertEqual(alloc_by_name["Inv One"]["shares"], 15000)
        self.assertEqual(alloc_by_name["Inv One"]["equity_pct"], 12.0)
        self.assertEqual(alloc_by_name["Inv Two"]["allocated_amount"], 40000.0)
        self.assertEqual(alloc_by_name["Inv Two"]["shares"], 10000)
        self.assertEqual(alloc_by_name["Inv Two"]["equity_pct"], 8.0)

        # Failed commitment excluded
        self.assertEqual(len(pdata["excluded_commitments"]), 1)

        # Confirm allocation & block duplicate
        conf = await self.client.post(
            f"/api/v1/founder/campaigns/{camp_id}/aif-allocate",
            headers={"Authorization": f"Bearer {f_tok}"},
            json={},
        )
        self.assertEqual(conf.status_code, 201)

        dup = await self.client.post(
            f"/api/v1/founder/campaigns/{camp_id}/aif-allocate",
            headers={"Authorization": f"Bearer {f_tok}"},
            json={},
        )
        self.assertEqual(dup.status_code, 400)
