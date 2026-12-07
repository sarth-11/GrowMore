"""
Provider-Independent Payment Gateway Abstraction for GrowMore.

Keeps the current simulated Mock AIF payment flow strictly separated from
future real payment gateway integrations (e.g., Razorpay, Cashfree, Stripe)
while managing `payments` records and authoritative server-side status updates.
"""

import hmac
import hashlib
import uuid
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from decimal import Decimal
from bson import ObjectId

from config.database import get_db

PAYMENT_STATUS_INITIATED = "Payment_Initiated"
PAYMENT_STATUS_PENDING = "Payment_Pending"
PAYMENT_STATUS_SUCCESS = "Payment_Successful"
PAYMENT_STATUS_FAILED = "Payment_Failed"
PAYMENT_STATUS_CANCELLED = "Cancelled"
PAYMENT_STATUS_REFUNDED = "Refunded"


def _id_variants(raw_id: object) -> list:
    s = str(raw_id or "")
    variants: list = [s]
    if ObjectId.is_valid(s):
        variants.append(ObjectId(s))
    return variants


def serialize_payment(doc: dict) -> dict:
    created_at = doc.get("created_at")
    updated_at = doc.get("updated_at")
    return {
        "_id": str(doc["_id"]),
        "payment_id": doc.get("payment_id", str(doc["_id"])),
        "investment_id": str(doc.get("investment_id", "")),
        "campaign_id": str(doc.get("campaign_id", "")),
        "investor_id": str(doc.get("investor_id", "")),
        "amount": float(doc.get("amount", 0) or 0),
        "currency": doc.get("currency", "INR"),
        "provider": doc.get("provider", "mock_aif"),
        "provider_order_id": doc.get("provider_order_id"),
        "provider_payment_id": doc.get("provider_payment_id"),
        "payment_status": doc.get("payment_status", PAYMENT_STATUS_PENDING),
        "is_simulated": bool(doc.get("is_simulated", True)),
        "created_at": created_at.isoformat() if isinstance(created_at, datetime) else str(created_at or ""),
        "updated_at": updated_at.isoformat() if isinstance(updated_at, datetime) else str(updated_at or ""),
    }


class PaymentProviderInterface(ABC):
    provider_name: str
    is_simulated: bool

    @abstractmethod
    def build_order(self, payment_id: str, amount: Decimal, currency: str) -> dict:
        raise NotImplementedError

    @abstractmethod
    def verify_signature(self, payload: dict, signature: str | None) -> bool:
        raise NotImplementedError


class MockPaymentProvider(PaymentProviderInterface):
    provider_name = "mock_aif"
    is_simulated = True

    def build_order(self, payment_id: str, amount: Decimal, currency: str) -> dict:
        uid = uuid.uuid4().hex[:10].upper()
        return {
            "provider_order_id": f"MOCK-ORD-{uid}",
            "provider_payment_id": None,
            "aif_reference_prefix": "AIF-GM",
            "next_action": "COMPLETE_SIMULATED_PAYMENT",
            "simulation": True,
        }

    def verify_signature(self, payload: dict, signature: str | None) -> bool:
        # Simulated provider validates server-side commitment existence & state transitions.
        # Future providers verify HMAC-SHA256 webhook/checkout signatures using provider secret.
        if signature and payload.get("webhook_secret"):
            expected = hmac.new(
                str(payload["webhook_secret"]).encode(),
                str(payload.get("provider_payment_id", "")).encode(),
                hashlib.sha256,
            ).hexdigest()
            return hmac.compare_digest(expected, signature)
        return True


def _get_provider(provider_name: str = "mock_aif") -> PaymentProviderInterface:
    if provider_name == "mock_aif":
        return MockPaymentProvider()
    raise ValueError(f"Unsupported payment provider: {provider_name}")


async def create_payment_order(
    *,
    investment_id: str,
    campaign_id: str,
    investor_id: str,
    amount: float | Decimal,
    currency: str = "INR",
    provider: str = "mock_aif",
) -> dict:
    db = get_db()
    gateway = _get_provider(provider)
    amount_dec = Decimal(str(amount))
    if amount_dec <= 0:
        raise ValueError("Payment order amount must be positive")

    now = datetime.now(timezone.utc)
    payment_id = f"PAY-{uuid.uuid4().hex[:12].upper()}"
    order_meta = gateway.build_order(payment_id, amount_dec, currency)

    doc = {
        "payment_id": payment_id,
        "investment_id": ObjectId(investment_id) if ObjectId.is_valid(str(investment_id)) else investment_id,
        "campaign_id": ObjectId(campaign_id) if ObjectId.is_valid(str(campaign_id)) else campaign_id,
        "investor_id": ObjectId(investor_id) if ObjectId.is_valid(str(investor_id)) else investor_id,
        "amount": float(amount_dec),
        "currency": currency,
        "provider": gateway.provider_name,
        "provider_order_id": order_meta["provider_order_id"],
        "provider_payment_id": order_meta.get("provider_payment_id"),
        "payment_status": PAYMENT_STATUS_INITIATED,
        "is_simulated": gateway.is_simulated,
        "webhook_events": [],
        "created_at": now,
        "updated_at": now,
    }
    res = await db.payments.insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_payment(doc)


async def verify_payment(
    *,
    payment_id: str,
    payload: dict | None = None,
    signature: str | None = None,
) -> dict:
    db = get_db()
    payment = await db.payments.find_one({"payment_id": payment_id})
    if not payment:
        raise ValueError("Payment record not found")

    gateway = _get_provider(payment.get("provider", "mock_aif"))
    if not gateway.verify_signature(payload or {}, signature):
        raise ValueError("Payment signature verification failed")

    return serialize_payment(payment)


async def handle_payment_webhook(
    *,
    provider: str,
    event_id: str,
    payment_id: str,
    outcome: str,
    payload: dict | None = None,
    signature: str | None = None,
) -> dict:
    """
    Idempotent webhook processor: guards against duplicate event delivery.
    """
    db = get_db()
    gateway = _get_provider(provider)
    if not gateway.verify_signature(payload or {}, signature):
        raise ValueError("Invalid webhook signature")

    payment = await db.payments.find_one({"payment_id": payment_id})
    if not payment:
        raise ValueError("Payment record not found")

    if event_id in (payment.get("webhook_events") or []):
        return serialize_payment(payment)

    await db.payments.update_one(
        {"_id": payment["_id"]},
        {"$addToSet": {"webhook_events": event_id}},
    )

    if outcome == "success":
        return await mark_payment_success(investment_id=str(payment["investment_id"]))
    if outcome == "fail":
        return await mark_payment_failed(
            investment_id=str(payment["investment_id"]),
            reason=(payload or {}).get("reason", "Payment failed via webhook"),
        )
    return serialize_payment(await db.payments.find_one({"_id": payment["_id"]}))


async def mark_payment_success(
    *,
    investment_id: str,
    provider_payment_id: str | None = None,
) -> dict:
    db = get_db()
    now = datetime.now(timezone.utc)
    inv_variants = _id_variants(investment_id)
    ref = provider_payment_id or f"AIF-GM-{uuid.uuid4().hex[:10].upper()}"

    payment = await db.payments.find_one({"investment_id": {"$in": inv_variants}})
    if payment:
        if payment.get("payment_status") == PAYMENT_STATUS_SUCCESS:
            return serialize_payment(payment)
        await db.payments.update_one(
            {"_id": payment["_id"]},
            {
                "$set": {
                    "payment_status": PAYMENT_STATUS_SUCCESS,
                    "provider_payment_id": ref,
                    "updated_at": now,
                }
            },
        )
        updated = await db.payments.find_one({"_id": payment["_id"]})
        return serialize_payment(updated)

    # Create reconciled payment record for legacy commitments lacking a payment row
    commitment = await db.investment_commitments.find_one({"_id": {"$in": inv_variants}})
    if not commitment:
        commitment = await db.commitments.find_one({"_id": {"$in": inv_variants}})
    if not commitment:
        raise ValueError("Investment commitment not found")

    payment_doc = {
        "payment_id": f"PAY-{uuid.uuid4().hex[:12].upper()}",
        "investment_id": commitment["_id"],
        "campaign_id": commitment.get("campaign_id"),
        "investor_id": commitment.get("investor_id"),
        "amount": float(commitment.get("amount_committed", 0) or 0),
        "currency": "INR",
        "provider": "mock_aif",
        "provider_order_id": f"MOCK-ORD-{uuid.uuid4().hex[:8].upper()}",
        "provider_payment_id": ref,
        "payment_status": PAYMENT_STATUS_SUCCESS,
        "is_simulated": True,
        "webhook_events": [],
        "created_at": now,
        "updated_at": now,
    }
    res = await db.payments.insert_one(payment_doc)
    payment_doc["_id"] = res.inserted_id
    return serialize_payment(payment_doc)


async def mark_payment_failed(
    *,
    investment_id: str,
    reason: str | None = None,
    status_label: str = PAYMENT_STATUS_FAILED,
) -> dict | None:
    db = get_db()
    now = datetime.now(timezone.utc)
    inv_variants = _id_variants(investment_id)
    payment = await db.payments.find_one({"investment_id": {"$in": inv_variants}})
    if payment:
        await db.payments.update_one(
            {"_id": payment["_id"]},
            {
                "$set": {
                    "payment_status": status_label,
                    "failure_reason": reason,
                    "updated_at": now,
                }
            },
        )
        updated = await db.payments.find_one({"_id": payment["_id"]})
        return serialize_payment(updated)
    return None


async def refund_payment(payment_id: str, reason: str | None = None) -> dict:
    db = get_db()
    payment = await db.payments.find_one({"payment_id": payment_id})
    if not payment:
        raise ValueError("Payment record not found")
    if payment.get("payment_status") != PAYMENT_STATUS_SUCCESS:
        raise ValueError("Only successful payments can be refunded")

    now = datetime.now(timezone.utc)
    await db.payments.update_one(
        {"_id": payment["_id"]},
        {
            "$set": {
                "payment_status": PAYMENT_STATUS_REFUNDED,
                "refund_reason": reason,
                "updated_at": now,
            }
        },
    )
    updated = await db.payments.find_one({"_id": payment["_id"]})
    return serialize_payment(updated)
