"""Pydantic schemas for seat endpoints."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict

from app.models.seat import SeatStatus


class SeatCreate(BaseModel):
    name: str
    ip_address: Optional[str] = None
    category_id: Optional[int] = None


class SeatUpdate(BaseModel):
    name: Optional[str] = None
    ip_address: Optional[str] = None
    category_id: Optional[int] = None


class SeatOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    status: SeatStatus
    ip_address: Optional[str] = None
    category_id: Optional[int] = None
    created_at: datetime