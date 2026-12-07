from motor.motor_asyncio import AsyncIOMotorClient
from config.settings import settings

_client: AsyncIOMotorClient | None = None


def get_client() -> AsyncIOMotorClient:
    global _client
    if _client is None:
        _client = AsyncIOMotorClient(settings.MONGO_URI)
    return _client


def get_db():
    return get_client()[settings.DB_NAME]


async def connect_db():
    client = get_client()
    await client.admin.command("ping")
    print(f"[DB] Connected to MongoDB — {settings.DB_NAME}")

    # Ensure clean indexes for auth collections
    db = client[settings.DB_NAME]
    try:
        verif_indexes = await db.email_verifications.index_information()
        if "user_id_1" in verif_indexes:
            await db.email_verifications.drop_index("user_id_1")
        await db.email_verifications.create_index([("registration_id", 1)])
        await db.email_verifications.create_index([("email", 1)])
        await db.users.create_index([("email", 1)], unique=True)
        await db.admins.create_index([("email", 1)], unique=True)
        await db.admins.create_index(
            [("singleton_key", 1)],
            unique=True,
            partialFilterExpression={"singleton_key": {"$exists": True}},
        )
        await db.admin_otps.create_index([("expires_at", 1)], expireAfterSeconds=0)
        await db.admin_otps.create_index([("email", 1)], unique=True)
        await db.documents.create_index([("startup_id", 1), ("document_category", 1)])
        await db.documents.create_index([("verification_status", 1)])
        await db.payments.create_index([("payment_id", 1)], unique=True)
        await db.payments.create_index([("investment_id", 1)])
        await db.allocations.create_index([("campaign_id", 1)], unique=True)
        await db.investment_commitments.create_index([("campaign_id", 1), ("investor_id", 1)])
    except Exception as e:
        print(f"[DB] Index setup note: {e}")


async def close_db():
    global _client
    if _client:
        _client.close()
        _client = None
        print("[DB] MongoDB connection closed")
