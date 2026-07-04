"""Customer model for Nexus - tracks gaming patrons with auto-built profiles."""
from datetime import datetime, timezone

from sqlalchemy import String, Integer, DateTime, Text, Boolean, Float
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
import enum


class MembershipTier(str, enum.Enum):
    bronze = "bronze"
    silver = "silver"
    gold = "gold"
    platinum = "platinum"
    vip = "vip"


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # Contact (optional)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    dob: Mapped[str | None] = mapped_column(String(10), nullable=True)  # YYYY-MM-DD

    # Profile (auto-built, soft-locked)
    total_playtime_hrs: Mapped[float] = mapped_column(Float, default=0.0)
    total_spend: Mapped[float] = mapped_column(Float, default=0.0)
    total_visits: Mapped[int] = mapped_column(Integer, default=0)
    total_orders: Mapped[int] = mapped_column(Integer, default=0)
    last_visit: Mapped[str | None] = mapped_column(String(50), nullable=True)
    average_session_length: Mapped[float] = mapped_column(Float, default=0.0)

    # Status
    membership_tier: Mapped[str] = mapped_column(String(20), default="bronze")
    custom_tags: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    banned: Mapped[bool] = mapped_column(Boolean, default=False)
    ban_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Walk-in
    is_walk_in: Mapped[bool] = mapped_column(Boolean, default=True)

    # Meta
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
