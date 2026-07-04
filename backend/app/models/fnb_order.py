"""F&B Order model for Nexus - independent food and beverage orders."""
from datetime import datetime, timezone
from sqlalchemy import Integer, String, Float, ForeignKey, Text, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class FnbOrder(Base):
    __tablename__ = "fnb_orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False)
    session_id: Mapped[int | None] = mapped_column(ForeignKey("sessions.id"), nullable=True)
    seat_id: Mapped[int | None] = mapped_column(ForeignKey("seats.id"), nullable=True)
    items: Mapped[str] = mapped_column(Text, nullable=False)  # JSON array
    total: Mapped[float] = mapped_column(Float, nullable=False)
    payment_mode: Mapped[str] = mapped_column(String(20), default="cash")
    status: Mapped[str] = mapped_column(String(20), default="completed")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
