from pydantic import BaseModel, field_validator
from datetime import datetime
from typing import Optional


class CampaignCreateRequest(BaseModel):
    target_amount: float
    equity_offered: float
    min_investment: float = 10000
    deadline: datetime

    @field_validator("target_amount")
    @classmethod
    def target_positive(cls, v: float) -> float:
        if v < 100000:
            raise ValueError("Target amount must be at least ₹1,00,000")
        return v

    @field_validator("equity_offered")
    @classmethod
    def equity_range(cls, v: float) -> float:
        if not (0.1 <= v <= 49.0):
            raise ValueError("Equity offered must be between 0.1% and 49%")
        return v

    @field_validator("deadline")
    @classmethod
    def deadline_future(cls, v: datetime) -> datetime:
        if v <= datetime.utcnow():
            raise ValueError("Deadline must be in the future")
        return v


class CampaignCloseRequest(BaseModel):
    reason: Optional[str] = None
