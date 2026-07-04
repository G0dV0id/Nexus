"""Pydantic schemas for pricing override endpoints."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class PricingOverrideCreate(BaseModel):
    seat_id: Optional[int] = None
    new_rate_per_minute: int
    description: Optional[str] = None
    start_time: datetime
    end_time: Optional[datetime] = None


class PricingOverrideOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    seat_id: Optional[int]
    new_rate_per_minute: int
    description: Optional[str]
    start_time: datetime
    end_time: Optional[datetime]
    created_at: datetime


class PricingOverrideUpdate(BaseModel):
    seat_id: Optional[int] = None
    new_rate_per_minute: Optional[int] = None
    description: Optional[str] = None
    start_time: Optional[datetime] = None
    end_time: Optional[datetime] = None
