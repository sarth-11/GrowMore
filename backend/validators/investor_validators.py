from pydantic import BaseModel, field_validator
from typing import Literal, Optional
import re


EXPERIENCE_LEVELS = Literal["None", "1-3 years", "3-5 years", "5-10 years", "10+ years"]
RISK_APPETITES = Literal["Conservative", "Moderate", "Aggressive"]


class InvestorProfileRequest(BaseModel):
    pan_number: str
    net_worth: float
    investment_experience: EXPERIENCE_LEVELS
    risk_appetite: RISK_APPETITES

    @field_validator("pan_number")
    @classmethod
    def validate_pan(cls, v: str) -> str:
        pan_regex = r"^[A-Z]{5}[0-9]{4}[A-Z]$"
        if not re.match(pan_regex, v.upper()):
            raise ValueError("Invalid PAN number format (e.g. ABCDE1234F)")
        return v.upper()

    @field_validator("net_worth")
    @classmethod
    def net_worth_positive(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Net worth cannot be negative")
        return v


class CommitmentRequest(BaseModel):
    campaign_id: str
    amount: float

    @field_validator("amount")
    @classmethod
    def amount_positive(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Amount must be positive")
        return v
