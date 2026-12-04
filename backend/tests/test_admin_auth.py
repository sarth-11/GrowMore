import asyncio
import sys
import unittest
from datetime import timedelta
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from pymongo.errors import ConnectionFailure

from config.database import close_db, connect_db, get_client, get_db
from config.settings import settings
from main import app
from models.admin_model import admin_document, utc_now
from repositories.admin_repository import create_admin, ensure_admin_indexes, inspect_admins_collection
from services.admin_service import OTP_EXPIRATION_SECONDS
from utils.password import hash_password, verify_password


class AdminAuthLifecycleTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self._orig_db_name = settings.DB_NAME
        settings.DB_NAME = "growmore_test_admin_auth"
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

    async def test_01_request_otp_succeeds_when_no_admin_exists(self) -> None:
        captured: list[tuple[str, str, str]] = []

        async def fake_send_email(to: str, name: str, otp: str) -> None:
            captured.append((to, name, otp))

        with patch("services.admin_service.send_admin_otp_email", side_effect=fake_send_email):
            resp = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Ananya Sharma", "email": "Ananya@GrowMore.in"},
            )

        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()["data"]
        self.assertEqual(data["email"], "ananya@growmore.in")
        self.assertEqual(data["expires_in"], OTP_EXPIRATION_SECONDS)
        self.assertEqual(data["expires_in_seconds"], OTP_EXPIRATION_SECONDS)
        self.assertEqual(len(captured), 1)
        self.assertEqual(len(captured[0][2]), 6)

        # Verifying OTP for an email with no active OTP record returns 404
        missing_otp_resp = await self.client.post(
            "/api/v1/admin/signup/verify-otp",
            json={"email": "missing@growmore.in", "otp": "123456"},
        )
        self.assertEqual(missing_otp_resp.status_code, 404)

        db = get_db()
        otp_doc = await db.admin_otps.find_one({"email": "ananya@growmore.in"})
        self.assertIsNotNone(otp_doc)
        self.assertNotEqual(otp_doc["otp_hash"], captured[0][2])
        self.assertEqual(otp_doc["purpose"], "admin_signup")
        self.assertFalse(otp_doc["is_verified"])
        self.assertEqual(await db.admins.count_documents({}), 0)

    async def test_02_incorrect_otp_rejected_and_attempt_limit_enforced(self) -> None:
        with patch("services.admin_service.send_admin_otp_email", new=AsyncMock()):
            req = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Attempt Admin", "email": "attempts@growmore.in"},
            )
            self.assertEqual(req.status_code, 200)

        for _ in range(settings.OTP_MAX_ATTEMPTS - 1):
            bad = await self.client.post(
                "/api/v1/admin/signup/verify-otp",
                json={"email": "attempts@growmore.in", "otp": "000000"},
            )
            self.assertEqual(bad.status_code, 400)

        locked = await self.client.post(
            "/api/v1/admin/signup/verify-otp",
            json={"email": "attempts@growmore.in", "otp": "000000"},
        )
        self.assertEqual(locked.status_code, 429)

    async def test_03_expired_otp_after_120_seconds_rejected(self) -> None:
        captured: list[str] = []

        async def fake_send(to: str, name: str, otp: str) -> None:
            captured.append(otp)

        with patch("services.admin_service.send_admin_otp_email", side_effect=fake_send):
            req = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Expired Admin", "email": "expired@growmore.in"},
            )
            self.assertEqual(req.status_code, 200)

        db = get_db()
        otp_doc = await db.admin_otps.find_one({"email": "expired@growmore.in"})
        created_at = otp_doc["created_at"]
        expires_at = otp_doc["expires_at"]
        self.assertEqual(round((expires_at - created_at).total_seconds()), 120)

        # Simulate elapsed >= 120 seconds
        await db.admin_otps.update_one(
            {"_id": otp_doc["_id"]},
            {"$set": {"expires_at": utc_now() - timedelta(seconds=1)}},
        )

        verify_resp = await self.client.post(
            "/api/v1/admin/signup/verify-otp",
            json={"email": "expired@growmore.in", "otp": captured[0]},
        )
        self.assertEqual(verify_resp.status_code, 400)
        self.assertIn("expired", verify_resp.json()["message"].lower())
        self.assertIsNone(await db.admin_otps.find_one({"email": "expired@growmore.in"}))
        self.assertEqual(await db.admins.count_documents({}), 0)

    async def test_04_resend_invalidates_previous_otp(self) -> None:
        captured: list[str] = []

        async def fake_send(to: str, name: str, otp: str) -> None:
            captured.append(otp)

        email = "resend@growmore.in"
        with patch("services.admin_service.send_admin_otp_email", side_effect=fake_send):
            r1 = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Resend Admin", "email": email},
            )
            self.assertEqual(r1.status_code, 200)

            # Immediate resend blocked by 30s cooldown
            cooldown_resp = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Resend Admin", "email": email},
            )
            self.assertEqual(cooldown_resp.status_code, 429)

            # Fast-forward past cooldown window
            db = get_db()
            await db.admin_otps.update_one(
                {"email": email},
                {"$set": {"resend_available_at": utc_now() - timedelta(seconds=1)}},
            )

            r2 = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Resend Admin", "email": email},
            )
            self.assertEqual(r2.status_code, 200)

        self.assertEqual(len(captured), 2)
        first_otp, second_otp = captured
        if first_otp != second_otp:
            old_verify = await self.client.post(
                "/api/v1/admin/signup/verify-otp",
                json={"email": email, "otp": first_otp},
            )
            self.assertEqual(old_verify.status_code, 400)

        new_verify = await self.client.post(
            "/api/v1/admin/signup/verify-otp",
            json={"email": email, "otp": second_otp},
        )
        self.assertEqual(new_verify.status_code, 200, new_verify.text)

    async def test_05_full_signup_to_login_dashboard_and_closed_registration(self) -> None:
        email = "chief.admin@growmore.in"
        password = "StrongAdmin@2026"
        captured: list[str] = []

        async def fake_send(to: str, name: str, otp: str) -> None:
            captured.append(otp)

        # Scenario 1 & 4: Request OTP and verify before expiration
        with patch("services.admin_service.send_admin_otp_email", side_effect=fake_send):
            req = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Chief Admin", "email": email},
            )
            self.assertEqual(req.status_code, 200, req.text)

        verify_resp = await self.client.post(
            "/api/v1/admin/signup/verify-otp",
            json={"email": email, "otp": captured[0]},
        )
        self.assertEqual(verify_resp.status_code, 200, verify_resp.text)
        reg_token = verify_resp.json()["data"]["registration_token"]
        self.assertTrue(reg_token)

        # Account must NOT exist before /complete
        db = get_db()
        self.assertEqual(await db.admins.count_documents({}), 0)

        # Scenario 5: Complete registration
        complete_resp = await self.client.post(
            "/api/v1/admin/signup/complete",
            json={
                "email": email,
                "registration_token": reg_token,
                "password": password,
                "confirm_password": password,
            },
        )
        self.assertEqual(complete_resp.status_code, 201, complete_resp.text)
        admin_data = complete_resp.json()["data"]["admin"]
        self.assertEqual(admin_data["email"], email)
        self.assertEqual(admin_data["role"], "admin")
        self.assertNotIn("password_hash", admin_data)
        self.assertIsNone(await db.admin_otps.find_one({"email": email}))

        stored = await db.admins.find_one({"email": email})
        self.assertIsNotNone(stored)
        self.assertTrue(verify_password(password, stored["password_hash"]))

        reg_audit = await db.admin_audit_logs.find_one(
            {"target_id": str(stored["_id"]), "action": "ADMIN_REGISTERED"}
        )
        self.assertIsNotNone(reg_audit)
        self.assertNotIn("password", str(reg_audit.get("details", "")).lower())
        self.assertNotIn(captured[0], str(reg_audit.get("details", "")))

        # Scenario 6 & 10: Duplicate registration & public registration closed after first admin
        dup_complete = await self.client.post(
            "/api/v1/admin/signup/complete",
            json={
                "email": email,
                "registration_token": reg_token,
                "password": password,
                "confirm_password": password,
            },
        )
        self.assertEqual(dup_complete.status_code, 403)

        second_signup = await self.client.post(
            "/api/v1/admin/signup/request-otp",
            json={"full_name": "Intruder", "email": "intruder@example.com"},
        )
        self.assertEqual(second_signup.status_code, 403)
        self.assertIn("closed", second_signup.json()["message"].lower())

        # Scenario 8: Login with incorrect credentials -> 401
        bad_login = await self.client.post(
            "/api/v1/admin/login",
            json={"email": email, "password": "WrongPassword@99"},
        )
        self.assertEqual(bad_login.status_code, 401)

        # Scenario 7: Login with valid credentials -> 200 + JWT
        good_login = await self.client.post(
            "/api/v1/admin/login",
            json={"email": email, "password": password},
        )
        self.assertEqual(good_login.status_code, 200, good_login.text)
        token = good_login.json()["data"]["token"]
        self.assertTrue(token)
        self.assertIn("access_token=", good_login.headers.get("set-cookie", ""))

        # Authenticated admin accesses /me, /overview, and /dashboard/summary
        me_resp = await self.client.get(
            "/api/v1/admin/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(me_resp.status_code, 200, me_resp.text)
        self.assertEqual(me_resp.json()["data"]["email"], email)
        self.assertEqual(me_resp.json()["data"]["role"], "admin")
        self.assertEqual(me_resp.json()["data"]["_id"], str(stored["_id"]))

        login_audit = await db.admin_audit_logs.find_one(
            {"target_id": str(stored["_id"]), "action": "ADMIN_LOGIN"}
        )
        self.assertIsNotNone(login_audit)
        self.assertNotIn(token, str(login_audit))

        overview_resp = await self.client.get(
            "/api/v1/admin/overview",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(overview_resp.status_code, 200, overview_resp.text)

        summary_resp = await self.client.get(
            "/api/v1/admin/dashboard/summary",
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(summary_resp.status_code, 200, summary_resp.text)

        # Scenario 9: Unauthenticated access to dashboard /me and /overview rejected -> 401
        unauth_client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        )
        try:
            self.assertEqual((await unauth_client.get("/api/v1/admin/me")).status_code, 401)
            self.assertEqual((await unauth_client.get("/api/v1/admin/overview")).status_code, 401)
        finally:
            await unauth_client.aclose()

        logout_resp = await self.client.post("/api/v1/admin/logout")
        self.assertEqual(logout_resp.status_code, 200)

    async def test_06_concurrent_initial_admin_completion_allows_only_one_admin(self) -> None:
        captured: dict[str, str] = {}

        async def fake_send(to: str, name: str, otp: str) -> None:
            captured[to] = otp

        with patch("services.admin_service.send_admin_otp_email", side_effect=fake_send):
            await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Race One", "email": "race1@growmore.in"},
            )
            await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Race Two", "email": "race2@growmore.in"},
            )

        v1 = await self.client.post(
            "/api/v1/admin/signup/verify-otp",
            json={"email": "race1@growmore.in", "otp": captured["race1@growmore.in"]},
        )
        v2 = await self.client.post(
            "/api/v1/admin/signup/verify-otp",
            json={"email": "race2@growmore.in", "otp": captured["race2@growmore.in"]},
        )
        t1 = v1.json()["data"]["registration_token"]
        t2 = v2.json()["data"]["registration_token"]

        res1, res2 = await asyncio.gather(
            self.client.post(
                "/api/v1/admin/signup/complete",
                json={
                    "email": "race1@growmore.in",
                    "registration_token": t1,
                    "password": "StrongAdmin@2026",
                },
            ),
            self.client.post(
                "/api/v1/admin/signup/complete",
                json={
                    "email": "race2@growmore.in",
                    "registration_token": t2,
                    "password": "StrongAdmin@2026",
                },
            ),
        )
        statuses = sorted([res1.status_code, res2.status_code])
        self.assertEqual(statuses, [201, 403])
        db = get_db()
        self.assertEqual(await db.admins.count_documents({}), 1)

    async def test_07_investor_and_startup_auth_remain_unaffected(self) -> None:
        captured_otps: list[str] = []

        async def fake_send_user_otp(to: str, name: str, otp: str) -> None:
            captured_otps.append(otp)

        with patch("services.auth_service.send_otp_email", side_effect=fake_send_user_otp):
            inv_reg = await self.client.post(
                "/api/v1/auth/register",
                json={
                    "name": "Ravi Investor",
                    "email": "ravi.investor@example.com",
                    "password": "InvestorPass123",
                    "role": "investor",
                },
            )
            self.assertEqual(inv_reg.status_code, 201, inv_reg.text)
            inv_id = inv_reg.json()["data"]["registration_id"]

            founder_reg = await self.client.post(
                "/api/v1/auth/register",
                json={
                    "name": "Priya Founder",
                    "email": "priya.founder@example.com",
                    "password": "FounderPass123",
                    "role": "founder",
                },
            )
            self.assertEqual(founder_reg.status_code, 201, founder_reg.text)
            founder_id = founder_reg.json()["data"]["registration_id"]

        inv_verify = await self.client.post(
            "/api/v1/auth/verify-email",
            json={
                "email": "ravi.investor@example.com",
                "registration_id": inv_id,
                "otp": captured_otps[0],
            },
        )
        self.assertEqual(inv_verify.status_code, 200, inv_verify.text)

        founder_verify = await self.client.post(
            "/api/v1/auth/verify-email",
            json={
                "email": "priya.founder@example.com",
                "registration_id": founder_id,
                "otp": captured_otps[1],
            },
        )
        self.assertEqual(founder_verify.status_code, 200, founder_verify.text)

        inv_login = await self.client.post(
            "/api/v1/auth/login",
            json={"email": "ravi.investor@example.com", "password": "InvestorPass123"},
        )
        self.assertEqual(inv_login.status_code, 200, inv_login.text)
        inv_token = inv_login.json()["data"]["token"]

        founder_login = await self.client.post(
            "/api/v1/auth/login",
            json={"email": "priya.founder@example.com", "password": "FounderPass123"},
        )
        self.assertEqual(founder_login.status_code, 200, founder_login.text)
        founder_token = founder_login.json()["data"]["token"]

        # Both can access /api/v1/auth/me, neither can access /api/v1/admin/me
        self.assertEqual(
            (await self.client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {inv_token}"})).status_code,
            200,
        )
        self.assertEqual(
            (await self.client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {founder_token}"})).status_code,
            200,
        )
        self.assertEqual(
            (await self.client.get("/api/v1/admin/me", headers={"Authorization": f"Bearer {inv_token}"})).status_code,
            403,
        )
        self.assertEqual(
            (await self.client.get("/api/v1/admin/me", headers={"Authorization": f"Bearer {founder_token}"})).status_code,
            403,
        )

    async def test_08_inactive_unverified_pending_otp_db_failure_and_placeholder_cases(self) -> None:
        # Case: Valid completed but inactive admin still blocks public signup (403)
        await create_admin(
            admin_document(
                full_name="Inactive Admin",
                email="inactive@growmore.in",
                password_hash=hash_password("StrongAdmin@2026"),
                is_active=False,
                is_verified=True,
            )
        )
        r_inactive = await self.client.post(
            "/api/v1/admin/signup/request-otp",
            json={"full_name": "Another", "email": "another@growmore.in"},
        )
        self.assertEqual(r_inactive.status_code, 403)

        # Case: Unverified/incomplete admin doc is NOT a completed admin account
        db = get_db()
        await db.admins.delete_many({})
        await create_admin(
            admin_document(
                full_name="Unverified Admin",
                email="unverified@growmore.in",
                password_hash=hash_password("StrongAdmin@2026"),
                is_active=True,
                is_verified=False,
            )
        )
        with patch("services.admin_service.send_admin_otp_email", new=AsyncMock()):
            r_unverified = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Real Initial Admin", "email": "real.initial@growmore.in"},
            )
            self.assertEqual(r_unverified.status_code, 200)

        # Case: Malformed/placeholder doc (like legacy 24-char hash + dict created_at)
        # is reported in diagnostics, NOT deleted, and does NOT block first valid admin signup
        await db.admins.delete_many({})
        await db.admin_otps.delete_many({})
        await db.admins.insert_one({
            "name": "Placeholder",
            "email": "your-email@example.com",
            "password_hash": "$2b$10$shortplaceholderhash",
            "role": "admin",
            "is_verified": True,
            "is_active": True,
            "created_at": {"date": "2026-12-02T00:00:00.000Z"},
        })
        diag = await inspect_admins_collection()
        self.assertEqual(diag["total"], 1)
        self.assertEqual(diag["completed_valid"], 0)
        self.assertEqual(len(diag["invalid_records"]), 1)
        self.assertIn("invalid_bcrypt_password_hash", diag["invalid_records"][0]["issues"])

        with patch("services.admin_service.send_admin_otp_email", new=AsyncMock()):
            r_with_placeholder = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Real Admin", "email": "real.admin@growmore.in"},
            )
            self.assertEqual(r_with_placeholder.status_code, 200)

        # Logging in with malformed hash returns 401 safely instead of 500
        bad_hash_login = await self.client.post(
            "/api/v1/admin/login",
            json={"email": "your-email@example.com", "password": "anypassword"},
        )
        self.assertEqual(bad_hash_login.status_code, 401)
        # Placeholder document was NOT deleted
        self.assertEqual(await db.admins.count_documents({}), 1)

        # Case: Pending OTP in admin_otps without completed admin allows signup
        await db.admins.delete_many({})
        await db.admin_otps.delete_many({})
        with patch("services.admin_service.send_admin_otp_email", new=AsyncMock()):
            r_first = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Pending One", "email": "pending1@growmore.in"},
            )
            self.assertEqual(r_first.status_code, 200)
            self.assertEqual(await db.admin_otps.count_documents({}), 1)
            self.assertEqual(await db.admins.count_documents({}), 0)

            r_second = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Pending Two", "email": "pending2@growmore.in"},
            )
            self.assertEqual(r_second.status_code, 200)

        # Case: MongoDB connection failure returns 503, never 403 closed
        with patch(
            "services.admin_service.inspect_admins_collection",
            side_effect=ConnectionFailure("MongoDB unreachable"),
        ):
            r_db_fail = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "DB Down", "email": "dbdown@growmore.in"},
            )
        self.assertEqual(r_db_fail.status_code, 503)
        self.assertNotIn("closed", r_db_fail.json()["message"].lower())
        self.assertNotIn("MongoDB unreachable", r_db_fail.text)

    async def test_09_role_specific_email_uniqueness_and_shared_email_across_roles(self) -> None:
        db = get_db()
        await db.admins.delete_many({})
        await db.admin_otps.delete_many({})

        # 1. Email exists only in investors (and verified investor in users) -> Admin OTP allowed (200)
        await db.users.insert_one({
            "name": "Existing Investor",
            "email": "investor.only@growmore.in",
            "password_hash": hash_password("InvestorPass@123"),
            "role": "investor",
            "email_verified": True,
            "is_verified": True,
            "is_active": True,
        })
        await db.investors.insert_one({"email": "investor.only@growmore.in", "full_name": "Existing Investor"})
        with patch("services.admin_service.send_admin_otp_email", new=AsyncMock()):
            r_inv = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Admin Investor", "email": "investor.only@growmore.in"},
            )
        self.assertEqual(r_inv.status_code, 200, r_inv.text)

        # 2. Email exists only in startups -> Admin OTP allowed (200)
        await db.startups.insert_one({
            "founder_email": "startup.only@growmore.in",
            "legal_name": "Startup Only Pvt Ltd",
        })
        with patch("services.admin_service.send_admin_otp_email", new=AsyncMock()):
            r_startup = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Admin Startup", "email": "startup.only@growmore.in"},
            )
        self.assertEqual(r_startup.status_code, 200, r_startup.text)

        # 3. Email exists in BOTH investors and startups -> Admin OTP allowed, and first admin
        #    can complete registration, log in as admin, AND investor with same email still logs in
        #    without gaining admin access!
        shared_email = "sarthak.shared@growmore.in"
        investor_pw = "InvestorPass@123"
        admin_pw = "AdminStrong@2026"

        await db.users.insert_one({
            "name": "Sarthak Investor",
            "email": shared_email,
            "password_hash": hash_password(investor_pw),
            "role": "investor",
            "email_verified": True,
            "is_verified": True,
            "is_active": True,
        })
        await db.investors.insert_one({"email": shared_email, "full_name": "Sarthak Investor"})
        await db.startups.insert_one({"founder_email": shared_email, "legal_name": "Shared Startup Pvt Ltd"})

        captured: list[str] = []

        async def fake_send_admin_otp(to: str, name: str, otp: str) -> None:
            captured.append(otp)

        with patch("services.admin_service.send_admin_otp_email", side_effect=fake_send_admin_otp):
            r_shared = await self.client.post(
                "/api/v1/admin/signup/request-otp",
                json={"full_name": "Sarthak Admin", "email": shared_email},
            )
        self.assertEqual(r_shared.status_code, 200, r_shared.text)

        v_resp = await self.client.post(
            "/api/v1/admin/signup/verify-otp",
            json={"email": shared_email, "otp": captured[0]},
        )
        self.assertEqual(v_resp.status_code, 200, v_resp.text)
        reg_token = v_resp.json()["data"]["registration_token"]

        c_resp = await self.client.post(
            "/api/v1/admin/signup/complete",
            json={
                "email": shared_email,
                "registration_token": reg_token,
                "password": admin_pw,
                "confirm_password": admin_pw,
            },
        )
        self.assertEqual(c_resp.status_code, 201, c_resp.text)

        # Admin logs in via /api/v1/admin/login with admin password
        admin_login = await self.client.post(
            "/api/v1/admin/login",
            json={"email": shared_email, "password": admin_pw},
        )
        self.assertEqual(admin_login.status_code, 200, admin_login.text)
        admin_token = admin_login.json()["data"]["token"]
        self.assertEqual(
            (await self.client.get("/api/v1/admin/me", headers={"Authorization": f"Bearer {admin_token}"})).status_code,
            200,
        )

        # Investor with the SAME email logs in via /api/v1/auth/login with investor password
        # and CANNOT access admin endpoints
        inv_login = await self.client.post(
            "/api/v1/auth/login",
            json={"email": shared_email, "password": investor_pw},
        )
        self.assertEqual(inv_login.status_code, 200, inv_login.text)
        inv_token = inv_login.json()["data"]["token"]
        self.assertEqual(
            (await self.client.get("/api/v1/admin/me", headers={"Authorization": f"Bearer {inv_token}"})).status_code,
            403,
        )

        # Duplicate admin with same email rejected (403 closed / 409 conflict)
        dup_admin = await self.client.post(
            "/api/v1/admin/signup/request-otp",
            json={"full_name": "Duplicate Admin", "email": shared_email},
        )
        self.assertIn(dup_admin.status_code, (403, 409))

        # Duplicate investor registration with same email in `users` rejected (400)
        dup_investor = await self.client.post(
            "/api/v1/auth/register",
            json={
                "name": "Duplicate Investor",
                "email": shared_email,
                "password": investor_pw,
                "role": "investor",
            },
        )
        self.assertEqual(dup_investor.status_code, 400)

        # 4. Placeholder/incomplete doc in admins with SAME email still triggers 409 duplicate in admins
        await db.admins.delete_many({})
        await db.admin_otps.delete_many({})
        await db.admins.insert_one({
            "name": "Placeholder Admin",
            "email": "existing.in.admins@growmore.in",
            "password_hash": "$2b$10$shortplaceholderhash",
            "role": "admin",
            "is_verified": True,
            "is_active": True,
            "created_at": {"date": "2026-12-02T00:00:00.000Z"},
        })
        dup_in_admins = await self.client.post(
            "/api/v1/admin/signup/request-otp",
            json={"full_name": "Existing Admin", "email": "existing.in.admins@growmore.in"},
        )
        self.assertEqual(dup_in_admins.status_code, 409)


if __name__ == "__main__":
    unittest.main(verbosity=2)
