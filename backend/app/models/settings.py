"""Settings model — single-row configuration table for Nexus."""
from sqlalchemy import Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class Settings(Base):
    __tablename__ = "settings"

    id: Mapped[int] = mapped_column(primary_key=True)
    rate_per_minute: Mapped[int] = mapped_column(Integer, default=500)  # in cents
