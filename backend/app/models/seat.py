"""Seat model for Nexus — gaming PC / station management."""
import enum
from datetime import datetime, timezone

from sqlalchemy import String, Enum, DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class SeatStatus(str, enum.Enum):
    free = "free"
    occupied = "occupied"
    paused = "paused"


class Seat(Base):
    __tablename__ = "seats"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[SeatStatus] = mapped_column(
        Enum(SeatStatus, name="seat_status"),
        default=SeatStatus.free,
        nullable=False
    )
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    agent_token_hash: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category_id: Mapped[int | None] = mapped_column(ForeignKey("seat_categories.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
