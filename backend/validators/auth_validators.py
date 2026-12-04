import re
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, field_validator, model_validator

COMPANY_TYPES = Literal[
    "Pvt Ltd",
    "OPC",
    "LLP",
    "Partnership",
    "Proprietorship",
]

SECTOR_LIST = [
    "FinTech (Payments, Lending, WealthTech, InsurTech)",
    "SaaS & Enterprise Software (B2B tools, DevTools, Cybersecurity)",
    "AI & DeepTech (GenAI, ML, Robotics, SpaceTech)",
    "HealthTech & MedTech (Telemedicine, Diagnostics, Biotech)",
    "EdTech & SkillTech (Upskilling, Test Prep, K-12)",
    "D2C & Consumer Brands (FMCG, Fashion, Food & Beverage)",
    "E-Commerce & Marketplaces (B2B/B2C Commerce, Quick Commerce)",
    "ClimateTech & Clean Energy (EV, Solar, Waste Management, Sustainability)",
    "AgriTech (FarmTech, Supply Chain, Dairy/Food Processing)",
    "Logistics & Supply Chain (Freight, Warehousing, Delivery Tech)",
    "Mobility & Automotive (Ride-sharing, Fleet Management, EV Infra)",
    "PropTech & Real Estate (Co-living, Construction Tech, Rentals)",
    "Media, Gaming & Creator Economy (OTT, Esports, Social Platforms)",
    "Hardware, IoT & Manufacturing (Electronics, Drones, Industrial)",
    "Other",
]

STAGE_TYPES = Literal[
    "Ideation",
    "MVP",
    "Early Traction",
    "Early Revenue",
    "Growth",
]

REGISTRATION_NUMBER_REGEXES = {
    "Pvt Ltd": (
        r"^[LU][0-9]{5}[A-Z]{2}[0-9]{4}PTC[0-9]{6}$",
        "Enter a valid 21-character Private Limited CIN (e.g., U72900GJ2024PTC123456).",
    ),
    "OPC": (
        r"^[LU][0-9]{5}[A-Z]{2}[0-9]{4}OPC[0-9]{6}$",
        "Enter a valid 21-character OPC CIN (e.g., U72900GJ2024OPC123456).",
    ),
    "LLP": (
        r"^[A-Z]{3}-?[0-9]{4}$",
        "Enter a valid LLPIN (e.g., AAB-1234).",
    ),
    "Partnership": (
        r"^[A-Z]{3}F[A-Z][0-9]{4}[A-Z]$",
        "Enter a valid 10-character Partnership Firm PAN (4th letter must be 'F', e.g., AABFM1234K).",
    ),
}

COMPANY_REGISTRATION_CONFIG = REGISTRATION_NUMBER_REGEXES

PROPRIETORSHIP_UDYAM_REGEX = r"^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$"
PROPRIETORSHIP_GSTIN_REGEX = r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$"
PROPRIETORSHIP_PAN_REGEX = r"^[A-Z]{5}[0-9]{4}[A-Z]$"
PROPRIETORSHIP_ERROR = "Enter a valid Udyam Registration Number, 15-character GSTIN, or 10-character PAN."

PHONE_REGEX = r"^[6-9]\d{9}$"


def validate_reg_num(company_type: str, reg_num: str) -> str:
    normalized = reg_num.strip().upper()
    if company_type in REGISTRATION_NUMBER_REGEXES:
        pattern, err_msg = REGISTRATION_NUMBER_REGEXES[company_type]
        if not re.match(pattern, normalized):
            raise ValueError(err_msg)
    elif company_type == "Proprietorship":
        is_udyam = bool(re.match(PROPRIETORSHIP_UDYAM_REGEX, normalized))
        is_gstin = bool(re.match(PROPRIETORSHIP_GSTIN_REGEX, normalized))
        is_pan = bool(re.match(PROPRIETORSHIP_PAN_REGEX, normalized))
        if not (is_udyam or is_gstin or is_pan):
            raise ValueError(PROPRIETORSHIP_ERROR)
    else:
        raise ValueError(f"Invalid company type: {company_type}")
    return normalized


def validate_indian_phone(v: str) -> str:
    cleaned = v.strip()
    if cleaned.startswith("+91"):
        cleaned = cleaned[3:].strip()
    elif cleaned.startswith("91") and len(cleaned) == 12:
        cleaned = cleaned[2:].strip()
    if not re.match(PHONE_REGEX, cleaned):
        raise ValueError("Invalid phone number. Must be a valid 10-digit Indian mobile number (starts with 6-9).")
    return f"+91{cleaned}"


class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: Literal["founder", "investor"]

    @field_validator("name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        if len(v.strip()) < 2:
            raise ValueError("Name must be at least 2 characters")
        return v.strip()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class InvestorIndividualRegister(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: str
    state: str
    city: str
    country: str = "India"
    company_name: str
    designation: str
    employee_id: str
    address: str

    @field_validator("name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Full Name must be at least 2 characters")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("company_name")
    @classmethod
    def company_name_not_empty(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Company Name is required and must be at least 2 characters")
        return cleaned

    @field_validator("designation")
    @classmethod
    def designation_not_empty(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Designation is required and must be at least 2 characters")
        return cleaned

    @field_validator("employee_id")
    @classmethod
    def employee_id_not_empty(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if not cleaned:
            raise ValueError("Employee ID is required")
        return cleaned

    @field_validator("state", "city", "address")
    @classmethod
    def location_fields_not_empty(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if not cleaned:
            raise ValueError("Field cannot be empty")
        return cleaned

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("phone")
    @classmethod
    def phone_valid(cls, v: str) -> str:
        return validate_indian_phone(v)


class InvestorStartupRegister(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: str
    state: str
    city: str
    country: str = "India"
    company_name: str
    company_type: COMPANY_TYPES
    designation: str
    registration_number: str
    address: str

    @field_validator("name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        if len(v.strip()) < 2:
            raise ValueError("Signatory Name must be at least 2 characters")
        return v.strip()

    @field_validator("company_name")
    @classmethod
    def company_not_empty(cls, v: str) -> str:
        if len(v.strip()) < 2:
            raise ValueError("Company Name must be at least 2 characters")
        return v.strip()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("phone")
    @classmethod
    def phone_valid(cls, v: str) -> str:
        return validate_indian_phone(v)

    @model_validator(mode="after")
    def validate_entity_registration(self):
        self.registration_number = validate_reg_num(self.company_type, self.registration_number)
        return self


class StartupRegister(BaseModel):
    email: EmailStr
    password: str
    brand_name: str
    legal_name: str
    sector: str
    custom_sector: Optional[str] = None
    phone: str
    stage: STAGE_TYPES
    company_type: COMPANY_TYPES
    registration_number: str
    state: str
    city: str
    country: str = "India"
    monthly_revenue: float
    website: str
    address: str

    @field_validator("brand_name")
    @classmethod
    def brand_not_empty(cls, v: str) -> str:
        if len(v.strip()) < 2:
            raise ValueError("Brand Name must be at least 2 characters")
        return v.strip()

    @field_validator("legal_name")
    @classmethod
    def legal_not_empty(cls, v: str) -> str:
        if len(v.strip()) < 2:
            raise ValueError("Legal Name must be at least 2 characters")
        return v.strip()

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("phone")
    @classmethod
    def phone_valid(cls, v: str) -> str:
        return validate_indian_phone(v)

    @field_validator("monthly_revenue")
    @classmethod
    def revenue_non_negative(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Monthly revenue must be greater than or equal to 0.")
        return v

    @field_validator("website")
    @classmethod
    def validate_website(cls, v: str) -> str:
        trimmed = v.strip()
        if not re.match(r"^https?://[^\s/$.?#].[^\s]*$", trimmed, re.IGNORECASE):
            raise ValueError("Enter a valid website URL starting with http:// or https://")
        return trimmed

    @model_validator(mode="after")
    def validate_startup_fields(self):
        # Validate sector and custom_sector
        if self.sector == "Other":
            if not self.custom_sector or not self.custom_sector.strip():
                raise ValueError("custom_sector is required when sector is 'Other'.")
            self.custom_sector = self.custom_sector.strip()
        else:
            self.custom_sector = None

        # Validate registration_number
        self.registration_number = validate_reg_num(self.company_type, self.registration_number)
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class VerifyOTPRequest(BaseModel):
    email: EmailStr
    registration_id: Optional[str] = None
    otp: str

    @field_validator("otp")
    @classmethod
    def validate_otp(cls, v: str) -> str:
        if not v.isdigit() or len(v) != 6:
            raise ValueError("OTP must be a 6-digit number")
        return v


class ResendOTPRequest(BaseModel):
    registration_id: Optional[str] = None
    email: Optional[EmailStr] = None
