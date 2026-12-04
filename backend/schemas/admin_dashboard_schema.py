from typing import Any, Optional

from pydantic import BaseModel, Field


class UsersSummarySchema(BaseModel):
    total: int = 0
    admins: int = 0
    investors: int = 0
    startups: int = 0
    identity_basis: str = "unique_email_across_collections"


class StartupsSummarySchema(BaseModel):
    total: int = 0


class CampaignsSummarySchema(BaseModel):
    total: int = 0
    active: int = 0
    closed: int = 0
    draft: int = 0


class InvestmentsSummarySchema(BaseModel):
    total_commitments: int = 0
    total_committed_amount: float = 0.0
    status_breakdown: dict[str, int] = Field(default_factory=dict)


class MockAifSummarySchema(BaseModel):
    total_records: int = 0
    total_references: int = 0
    total_allocations: int = 0
    status_breakdown: dict[str, int] = Field(default_factory=dict)


class DashboardSummaryResponse(BaseModel):
    users: UsersSummarySchema
    startups: StartupsSummarySchema
    campaigns: CampaignsSummarySchema
    investments: InvestmentsSummarySchema
    mock_aif: MockAifSummarySchema


class RecentActivityItem(BaseModel):
    id: str
    admin_id: str
    admin_name: str = ""
    admin_email: str
    action: str
    target_type: str
    target_id: str
    status: Optional[str] = None
    details: dict[str, Any] | str = Field(default_factory=dict)
    created_at: str


class RecentActivitiesResponse(BaseModel):
    items: list[RecentActivityItem] = Field(default_factory=list)
    total: int = 0
    page: int = 1
    limit: int = 8
