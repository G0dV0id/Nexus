"""Configuration management for Nexus.

Uses pydantic-settings to load values from environment variables.
Copy `.env.example` to `.env` and fill in actual values for local development.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # ── Security ──
    SECRET_KEY: str  # no default — must be set

    # ── Database ──
    DATABASE_URL: str = "sqlite:///./nexus.db"

    # ── CORS ──
    CORS_ORIGINS: str = "http://localhost:5173"

    # ── Business logic ──
    RATE_PER_MINUTE: int = 500  # default rate in cents

    # ── Runtime ──
    DEBUG: bool = False

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
    )


# Singleton instance — imported everywhere settings are needed
settings = Settings()
