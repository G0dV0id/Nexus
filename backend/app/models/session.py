"""Session model for Nexus — tracks a single gaming session at a seat."""
import enum
from datetime import datetime, timezone

from sqlalchemy import Index, Integer, DateTime, Enum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class SessionStatus(str, enum.Enum):
    active = "active"
    paused = "paused"
    completed = "completed"


class Session(Base):
    __tablename__ = "sessions"

    # Optimise queries that filter by status + start_time (history/reports)
    __table_args__ = (
        Index("ix_sessions_status_start_time", "status", "start_time"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    seat_id: Mapped[int] = mapped_column(ForeignKey("seats.id"), nullable=False)
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("customers.id"), nullable=True)
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    duration: Mapped[int | None] = mapped_column(Integer, nullable=True)  # seconds
    cost: Mapped[int | None] = mapped_column(Integer, nullable=True)  # cost in cents
    rate_applied: Mapped[int | None] = mapped_column(Integer, nullable=True)  # rate in cents
    status: Mapped[SessionStatus] = mapped_column(
        Enum(SessionStatus, name="session_status"),
        default=SessionStatus.active,
        nullable=False
    )
    paused_seconds_total: Mapped[int] = mapped_column(Integer, default=0)
    paused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
