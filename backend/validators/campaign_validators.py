from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, field_validator


class CampaignCreateRequest(BaseModel):
    target_amount: float
    equity_offered: float
    min_investment: float = 10000
    max_investment: Optional[float] = None
    existing_shares: Optional[int] = 100000
    pre_money_valuation: Optional[float] = None
    title: Optional[str] = None
    description: Optional[str] = None
    product_name: Optional[str] = None
    problem_statement: Optional[str] = None
    proposed_solution: Optional[str] = None
    business_model: Optional[str] = None
    target_audience: Optional[str] = None
    market_opportunity: Optional[str] = None
    competitive_advantage: Optional[str] = None
    use_of_funds: Optional[str] = None
    pitch_deck_url: Optional[str] = None
    company_presentation_url: Optional[str] = None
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

    @field_validator("existing_shares")
    @classmethod
    def shares_positive(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v <= 0:
            raise ValueError("Existing shares must be greater than zero")
        return v

    @field_validator("pre_money_valuation")
    @classmethod
    def pre_money_positive(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v <= 0:
            raise ValueError("Pre-money valuation must be positive")
        return v

    @field_validator("deadline")
    @classmethod
    def deadline_future(cls, v: datetime) -> datetime:
        comparable = v.replace(tzinfo=timezone.utc) if v.tzinfo is None else v
        if comparable <= datetime.now(timezone.utc):
            raise ValueError("Deadline must be in the future")
        return v


class CampaignUpdateRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    company_description: Optional[str] = None
    product_name: Optional[str] = None
    product_details: Optional[str] = None
    problem_statement: Optional[str] = None
    proposed_solution: Optional[str] = None
    business_model: Optional[str] = None
    target_audience: Optional[str] = None
    market_opportunity: Optional[str] = None
    competitive_advantage: Optional[str] = None
    use_of_funds: Optional[str] = None
    pitch_deck_url: Optional[str] = None
    company_presentation_url: Optional[str] = None
    target_amount: Optional[float] = None
    funding_goal: Optional[float] = None
    equity_offered: Optional[float] = None
    pre_money_valuation: Optional[float] = None
    min_investment: Optional[float] = None
    minimum_investment: Optional[float] = None
    max_investment: Optional[float] = None
    maximum_investment: Optional[float] = None
    existing_shares: Optional[int] = None
    deadline: Optional[datetime] = None
    end_date: Optional[datetime] = None

    @field_validator("target_amount", "funding_goal")
    @classmethod
    def check_goal(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v < 100000:
            raise ValueError("Target amount must be at least ₹1,00,000")
        return v

    @field_validator("equity_offered")
    @classmethod
    def check_equity(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and not (0.1 <= v <= 49.0):
            raise ValueError("Equity offered must be between 0.1% and 49%")
        return v

    @field_validator("min_investment", "minimum_investment", "max_investment", "maximum_investment")
    @classmethod
    def check_positive_amt(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v <= 0:
            raise ValueError("Investment limits must be positive")
        return v

    @field_validator("existing_shares")
    @classmethod
    def check_existing_shares(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v <= 0:
            raise ValueError("Existing shares must be greater than zero")
        return v

    @field_validator("pre_money_valuation")
    @classmethod
    def check_pre_money_val(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v <= 0:
            raise ValueError("Pre-money valuation must be positive")
        return v

    @field_validator("deadline", "end_date")
    @classmethod
    def check_deadline_future(cls, v: Optional[datetime]) -> Optional[datetime]:
        if v is not None:
            comparable = v.replace(tzinfo=timezone.utc) if v.tzinfo is None else v
            if comparable <= datetime.now(timezone.utc):
                raise ValueError("Deadline must be in the future")
        return v


class CampaignCloseRequest(BaseModel):
    reason: Optional[str] = None


class AifAllocationRequest(BaseModel):
    existing_shares: Optional[int] = None
    pre_money_valuation: Optional[float] = None

    @field_validator("existing_shares")
    @classmethod
    def check_shares(cls, v: Optional[int]) -> Optional[int]:
        if v is not None and v <= 0:
            raise ValueError("Existing shares must be positive")
        return v

    @field_validator("pre_money_valuation")
    @classmethod
    def check_pre_money(cls, v: Optional[float]) -> Optional[float]:
        if v is not None and v <= 0:
            raise ValueError("Pre-money valuation must be positive")
        return v
