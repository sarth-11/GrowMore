from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    MONGO_URI: str = Field(
        default="mongodb://localhost:27017",
        validation_alias=AliasChoices("MONGO_URI", "MONGODB_URL"),
    )
    DB_NAME: str = Field(
        default="growmore",
        validation_alias=AliasChoices("DB_NAME", "DATABASE_NAME"),
    )

    JWT_SECRET: str = "dev_secret_change_in_prod"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080  # 7 days

    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = Field(
        default="",
        validation_alias=AliasChoices("SMTP_USER", "SMTP_USERNAME"),
    )
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    EMAIL_FROM: str = "GrowMore <noreply@growmore.in>"

    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_URL: str = "http://localhost:8000"
    ENVIRONMENT: str = "development"

    LINKEDIN_CLIENT_ID: str = "actual_client_id"
    LINKEDIN_CLIENT_SECRET: str = "new_client_secret"


    GITHUB_CLIENT_ID: str = ""
    GITHUB_CLIENT_SECRET: str = ""

    ADMIN_EMAIL: str = "admin@growmore.in"
    ADMIN_PASSWORD: str = "GrowMore@Admin2026"
    ADMIN_NAME: str = "GrowMore Admin"

    OTP_EXPIRATION_SECONDS: int = 120
    OTP_MAX_ATTEMPTS: int = 5
    OTP_RESEND_COOLDOWN_SECONDS: int = 30
    ADMIN_REGISTRATION_COMPLETION_SECONDS: int = 600


settings = Settings()
