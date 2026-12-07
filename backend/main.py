from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config.database import connect_db, close_db
from config.settings import settings

from routes.v1.auth_routes import router as auth_router
from routes.v1.founder_routes import router as founder_router
from routes.v1.investor_routes import router as investor_router
from routes.v1.campaign_routes import router as campaign_router
from routes.v1.kyc_routes import router as kyc_router
from routes.v1.admin_routes import router as admin_auth_router
from routes.v1.admin import router as admin_router
from routes.v1.document_routes import router as document_router

@asynccontextmanager
async def lifespan(app: FastAPI):
                await connect_db()
                yield
                await close_db()

app = FastAPI(
title="GrowMore API",
description="Equity crowdfunding platform for early-stage Indian startups",
version="1.0.0",
lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_PREFIX = "/api/v1"

app.include_router(auth_router, prefix=API_PREFIX)
app.include_router(founder_router, prefix=API_PREFIX)
app.include_router(investor_router, prefix=API_PREFIX)
app.include_router(campaign_router, prefix=API_PREFIX)
app.include_router(kyc_router, prefix=API_PREFIX)
app.include_router(admin_auth_router, prefix=API_PREFIX)
app.include_router(admin_router, prefix=API_PREFIX)
app.include_router(document_router, prefix=API_PREFIX)

@app.get("/health", tags=["Health"])
async def health():
    return {
"status": "ok",
"service": "GrowMore API",
}
