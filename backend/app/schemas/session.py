"""Pydantic schemas for session endpoints."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict

from app.models.session import SessionStatus


class SessionCreate(BaseModel):
    seat_id: int
    customer_id: int


class SessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)


    id: int
    seat_id: int
    customer_id: Optional[int] = None
    start_time: datetime
    end_time: Optional[datetime] = None
    duration: Optional[int] = None
    cost: Optional[int] = None
    rate_applied: Optional[int] = None
    status: SessionStatus
    paused_seconds_total: int
    paused_at: Optional[datetime] = None
    created_at: datetime