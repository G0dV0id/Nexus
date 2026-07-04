"""Seat category model for Nexus - categorizes seats (PC, VR, Console, etc.)"""
from sqlalchemy import String, Integer, Float
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class SeatCategory(Base):
    __tablename__ = "seat_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    base_rate: Mapped[int] = mapped_column(Integer, default=500)  # cents per minute
    rate_multiplier: Mapped[float] = mapped_column(Float, default=1.0)
