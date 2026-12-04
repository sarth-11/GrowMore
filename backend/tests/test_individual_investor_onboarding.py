import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import httpx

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

PDF_SAMPLE_BYTES = b"%PDF-1.4\n%TestKYC\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"
PNG_SAMPLE_BYTES = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"


class IndividualInvestorOnboardingTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self._orig_db_name = settings.DB_NAME
        settings.DB_NAME = "growmore_test_individual_onboarding"
        self._created_files: list[Path] = []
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
        db = get_db()
        async for doc in db.kyc_documents.find({}, {"file_path": 1}):
            fp = doc.get("file_path")
            if fp:
                Path(fp).unlink(missing_ok=True)
        for p in self._created_files:
            p.unlink(missing_ok=True)
        await self.client.aclose()
        await get_client().drop_database(settings.DB_NAME)
        await close_db()
        settings.DB_NAME = self._orig_db_name

    def _base_payload(self, email: str = "ananya.investor@example.com") -> dict:
        return {
            "name": "Ananya Verma",
            "email": email,
            "password": "StrongPassword@123",
            "phone": "+919876543210",
            "state": "Maharashtra",
            "city": "Pune",
            "country": "India",
            "company_name": "FinScale Labs Pvt Ltd",
            "designation": "Senior Analyst",
            "employee_id": "EMP-4421",
            "address": "Baner Road, Pune",
        }

    async def _seed_admin_token(self) -> str:
        db = get_db()
        doc = admin_document(
            full_name="Compliance Admin",
            email="compliance@growmore.in",
            password_hash=hash_password("AdminPass@123"),
        )
        inserted = await db.admins.insert_one(doc)
        return create_access_token(str(inserted.inserted_id), role="admin")

    async def test_01_mandatory_fields_validation(self) -> None:
        for missing_field in ("company_name", "designation", "employee_id"):
            payload = self._base_payload(f"missing.{missing_field}@example.com")
            payload[missing_field] = "   "
            resp = await self.client.post("/api/v1/auth/register/investor/individual", json=payload)
            self.assertEqual(resp.status_code, 422, f"Expected 422 for whitespace {missing_field}")

    async def test_02_invalid_and_expired_otp_rejected_without_advancing(self) -> None:
        captured: list[str] = []

        async def fake_send_otp(to: str, name: str, otp: str) -> None:
            captured.append(otp)

        payload = self._base_payload("otp.cases@example.com")
        with patch("services.auth_service.send_otp_email", side_effect=fake_send_otp):
            reg_resp = await self.client.post("/api/v1/auth/register/investor/individual", json=payload)
        self.assertEqual(reg_resp.status_code, 201, reg_resp.text)
        reg_id = reg_resp.json()["data"]["registration_id"]
        self.assertEqual(reg_resp.json()["data"]["registration_status"], "pending_email_verification")
        self.assertNotIn("upload_token", reg_resp.json()["data"])
        self.assertEqual(reg_resp.json()["data"]["expires_in_seconds"], 120)

        # Incorrect OTP fails and stays at pending_email_verification
        bad_otp = await self.client.post(
            "/api/v1/auth/verify-email",
            json={"email": payload["email"], "registration_id": reg_id, "otp": "000000"},
        )
        self.assertEqual(bad_otp.status_code, 400)

        db = get_db()
        pending_doc = await db.pending_registrations.find_one({"email": payload["email"]})
        self.assertEqual(pending_doc["registration_status"], "pending_email_verification")

        # Expired OTP (> 120 seconds) rejected
        await db.email_verifications.update_many(
            {"registration_id": reg_id},
            {"$set": {"expires_at": datetime.now(timezone.utc) - timedelta(seconds=1)}},
        )
        expired_otp = await self.client.post(
            "/api/v1/auth/verify-email",
            json={"email": payload["email"], "registration_id": reg_id, "otp": captured[0]},
        )
        self.assertEqual(expired_otp.status_code, 400)
        self.assertIn("expired", expired_otp.json()["message"].lower())

        # Cooldown enforced then resend works
        cooldown_resp = await self.client.post(
            "/api/v1/auth/resend-otp",
            json={"email": payload["email"], "registration_id": reg_id},
        )
        self.assertEqual(cooldown_resp.status_code, 400)
        self.assertIn("wait", cooldown_resp.json()["message"].lower())

        await db.email_verifications.update_many(
            {"registration_id": reg_id},
            {"$set": {"resend_available_at": datetime.now(timezone.utc) - timedelta(seconds=1)}},
        )
        with patch("services.auth_service.send_otp_email", side_effect=fake_send_otp):
            resend_resp = await self.client.post(
                "/api/v1/auth/resend-otp",
                json={"email": payload["email"], "registration_id": reg_id},
            )
        self.assertEqual(resend_resp.status_code, 200, resend_resp.text)
        self.assertEqual(len(captured), 2)

    async def test_03_full_onboarding_missing_docs_approval_and_security(self) -> None:
        captured: list[str] = []

        async def fake_send_otp(to: str, name: str, otp: str) -> None:
            captured.append(otp)

        payload = self._base_payload("full.flow@example.com")
        with patch("services.auth_service.send_otp_email", side_effect=fake_send_otp):
            reg_resp = await self.client.post("/api/v1/auth/register/investor/individual", json=payload)
        self.assertEqual(reg_resp.status_code, 201)
        reg_id = reg_resp.json()["data"]["registration_id"]

        verify_resp = await self.client.post(
            "/api/v1/auth/verify-email",
            json={"email": payload["email"], "registration_id": reg_id, "otp": captured[0]},
        )
        self.assertEqual(verify_resp.status_code, 200, verify_resp.text)
        v_data = verify_resp.json()["data"]
        self.assertTrue(v_data["requires_document_upload"])
        self.assertEqual(v_data["registration_status"], "pending_document_upload")
        self.assertNotIn("token", v_data)
        upload_token = v_data["upload_token"]

        # Dashboard login denied at pending_document_upload
        pre_login = await self.client.post(
            "/api/v1/auth/login",
            json={"email": payload["email"], "password": payload["password"]},
        )
        self.assertEqual(pre_login.status_code, 401)
        self.assertIn("document", pre_login.json()["message"].lower())

        # Unauthorized document upload / status check without valid upload_token denied
        unauth_status = await self.client.get(
            f"/api/v1/auth/register/investor/individual/{reg_id}/status",
            cookies={"onboarding_token": "wrong-token"},
        )
        self.assertEqual(unauth_status.status_code, 401)

        # Invalid file extension rejected
        bad_file = await self.client.post(
            "/api/v1/kyc/upload",
            data={"registration_id": reg_id, "document_type": "aadhaar"},
            files={"file": ("script.txt", b"hello", "text/plain")},
            headers={"X-Upload-Token": upload_token},
        )
        self.assertEqual(bad_file.status_code, 400)

        # Upload only Aadhaar -> final submission blocked
        aadhaar_resp = await self.client.post(
            "/api/v1/kyc/upload",
            data={"registration_id": reg_id, "document_type": "aadhaar"},
            files={"file": ("aadhaar.pdf", PDF_SAMPLE_BYTES, "application/pdf")},
            headers={"X-Upload-Token": upload_token},
        )
        self.assertEqual(aadhaar_resp.status_code, 200, aadhaar_resp.text)
        aadhaar_doc_id = aadhaar_resp.json()["data"]["_id"]

        incomplete_submit = await self.client.post(
            f"/api/v1/auth/register/investor/individual/{reg_id}/submit",
            headers={"X-Upload-Token": upload_token},
        )
        self.assertEqual(incomplete_submit.status_code, 400)
        self.assertIn("aadhaar and pan", incomplete_submit.json()["message"].lower())

        # Upload PAN and complete final submission
        pan_resp = await self.client.post(
            "/api/v1/kyc/upload",
            data={"registration_id": reg_id, "document_type": "pan"},
            files={"file": ("pan.png", PNG_SAMPLE_BYTES, "image/png")},
            headers={"X-Upload-Token": upload_token},
        )
        self.assertEqual(pan_resp.status_code, 200, pan_resp.text)

        submit_resp = await self.client.post(
            f"/api/v1/auth/register/investor/individual/{reg_id}/submit",
            headers={"X-Upload-Token": upload_token},
        )
        self.assertEqual(submit_resp.status_code, 200, submit_resp.text)
        self.assertEqual(submit_resp.json()["data"]["registration"]["registration_status"], "pending_admin_review")

        # Pending investor cannot log in yet
        review_login = await self.client.post(
            "/api/v1/auth/login",
            json={"email": payload["email"], "password": payload["password"]},
        )
        self.assertEqual(review_login.status_code, 401)
        self.assertIn("administrator verification", review_login.json()["message"].lower())

        # Even with a forged/direct token pointing to an unapproved user, protected APIs deny access (403)
        db = get_db()
        temp_unapproved_id = (
            await db.users.insert_one(
                {
                    "name": "Temp Unapproved",
                    "email": "temp.unapproved@example.com",
                    "role": "investor",
                    "investor_type": "individual",
                    "kyc_status": "pending_admin_review",
                    "is_active": True,
                    "created_at": datetime.now(timezone.utc),
                }
            )
        ).inserted_id
        unapproved_token = create_access_token(str(temp_unapproved_id), role="investor")
        denied_profile = await self.client.get(
            "/api/v1/investor/profile",
            headers={"Authorization": f"Bearer {unapproved_token}"},
        )
        self.assertEqual(denied_profile.status_code, 403)

        # Non-admin cannot access KYC document endpoints
        non_admin_doc = await self.client.get(
            f"/api/v1/kyc/documents/{aadhaar_doc_id}/download",
            headers={"Authorization": f"Bearer {unapproved_token}"},
        )
        self.assertEqual(non_admin_doc.status_code, 403)

        # Admin reviews, downloads document, and approves
        admin_token = await self._seed_admin_token()
        admin_headers = {"Authorization": f"Bearer {admin_token}"}

        pending_list = await self.client.get("/api/v1/admin/registrations/pending", headers=admin_headers)
        self.assertEqual(pending_list.status_code, 200)
        self.assertTrue(any(item["_id"] == reg_id for item in pending_list.json()["data"]))

        doc_dl = await self.client.get(
            f"/api/v1/kyc/documents/{aadhaar_doc_id}/download", headers=admin_headers
        )
        self.assertEqual(doc_dl.status_code, 200)
        self.assertTrue(doc_dl.content.startswith(b"%PDF-"))

        approve_resp = await self.client.post(
            f"/api/v1/admin/registrations/{reg_id}/approve", headers=admin_headers
        )
        self.assertEqual(approve_resp.status_code, 200, approve_resp.text)
        self.assertTrue(approve_resp.json()["data"]["account_activated"])

        audit = await db.admin_audit_logs.find_one({"target_id": reg_id, "action": "APPROVE_KYC"})
        self.assertIsNotNone(audit)
        self.assertNotIn("aadhaar.pdf", str(audit))

        # Approved investor can now log in and access protected investor endpoints
        ok_login = await self.client.post(
            "/api/v1/auth/login",
            json={"email": payload["email"], "password": payload["password"]},
        )
        self.assertEqual(ok_login.status_code, 200, ok_login.text)
        inv_token = ok_login.json()["data"]["token"]

        prof_resp = await self.client.get(
            "/api/v1/investor/profile",
            headers={"Authorization": f"Bearer {inv_token}"},
        )
        self.assertEqual(prof_resp.status_code, 200, prof_resp.text)
        self.assertEqual(prof_resp.json()["data"]["company_name"], payload["company_name"])
        self.assertEqual(prof_resp.json()["data"]["verification_status"], "Approved")

    async def test_04_admin_rejection_denies_access_and_preserves_reason(self) -> None:
        captured: list[str] = []

        async def fake_send_otp(to: str, name: str, otp: str) -> None:
            captured.append(otp)

        payload = self._base_payload("reject.flow@example.com")
        with patch("services.auth_service.send_otp_email", side_effect=fake_send_otp):
            reg_resp = await self.client.post("/api/v1/auth/register/investor/individual", json=payload)
        reg_id = reg_resp.json()["data"]["registration_id"]

        verify_resp = await self.client.post(
            "/api/v1/auth/verify-email",
            json={"email": payload["email"], "registration_id": reg_id, "otp": captured[0]},
        )
        upload_token = verify_resp.json()["data"]["upload_token"]

        up_a = await self.client.post(
            "/api/v1/kyc/upload",
            data={"registration_id": reg_id, "document_type": "aadhaar"},
            files={"file": ("a.pdf", PDF_SAMPLE_BYTES, "application/pdf")},
            headers={"X-Upload-Token": upload_token},
        )
        self.assertEqual(up_a.status_code, 200, up_a.text)
        up_p = await self.client.post(
            "/api/v1/kyc/upload",
            data={"registration_id": reg_id, "document_type": "pan"},
            files={"file": ("p.pdf", PDF_SAMPLE_BYTES, "application/pdf")},
            headers={"X-Upload-Token": upload_token},
        )
        self.assertEqual(up_p.status_code, 200, up_p.text)
        sub_r = await self.client.post(
            f"/api/v1/auth/register/investor/individual/{reg_id}/submit",
            headers={"X-Upload-Token": upload_token},
        )
        self.assertEqual(sub_r.status_code, 200, sub_r.text)

        admin_token = await self._seed_admin_token()
        reject_resp = await self.client.post(
            f"/api/v1/admin/registrations/{reg_id}/reject",
            json={"reason": "Blurry PAN card copy submitted."},
            headers={"Authorization": f"Bearer {admin_token}"},
        )
        self.assertEqual(reject_resp.status_code, 200, reject_resp.text)

        rejected_login = await self.client.post(
            "/api/v1/auth/login",
            json={"email": payload["email"], "password": payload["password"]},
        )
        self.assertEqual(rejected_login.status_code, 401)
        self.assertIn("blurry pan card", rejected_login.json()["message"].lower())


if __name__ == "__main__":
    unittest.main()
