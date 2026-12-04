from pydantic import BaseModel, HttpUrl
from typing import Literal, Optional


SECTORS = Literal[
    "Fintech", "Edtech", "Healthtech", "Agritech", "SaaS",
    "D2C", "Deeptech", "Cleantech", "Logistics", "Other"
]

STAGES = Literal["Idea", "MVP", "Early Revenue", "Growth", "Pre-Series A"]

COMPANY_TYPES = Literal[
    "Private Limited", "LLP", "OPC", "Partnership", "Proprietorship"
]


class StartupCreateRequest(BaseModel):
    brand_name: str
    legal_name: str
    sector: SECTORS
    stage: STAGES
    company_type: COMPANY_TYPES
    city: str
    revenue: float = 0
    product_summary: str
    traction_summary: str
    website: Optional[str] = None
    pitch_deck_url: Optional[str] = None


class StartupUpdateRequest(BaseModel):
    brand_name: Optional[str] = None
    legal_name: Optional[str] = None
    sector: Optional[SECTORS] = None
    stage: Optional[STAGES] = None
    company_type: Optional[COMPANY_TYPES] = None
    city: Optional[str] = None
    revenue: Optional[float] = None
    product_summary: Optional[str] = None
    traction_summary: Optional[str] = None
    website: Optional[str] = None
    pitch_deck_url: Optional[str] = None
