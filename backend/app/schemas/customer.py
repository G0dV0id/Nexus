"""Pydantic schemas for customer endpoints."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class CustomerCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    dob: Optional[str] = None
    is_walk_in: bool = True


class CustomerProfileUpdate(BaseModel):
    """Editable fields that don't affect auto-calculated stats"""
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    dob: Optional[str] = None
    custom_tags: Optional[str] = None
    notes: Optional[str] = None
    banned: Optional[bool] = None
    ban_reason: Optional[str] = None


class CustomerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    phone: Optional[str]
    email: Optional[str]
    dob: Optional[str]
    total_playtime_hrs: float
    total_spend: float
    total_visits: int
    total_orders: int
    last_visit: Optional[str]
    average_session_length: float
    membership_tier: str
    custom_tags: Optional[str]
    notes: Optional[str]
    banned: bool
    is_walk_in: bool
    created_at: datetime


# Backward-compatible aliases for v1 routers
CustomerUpdate = CustomerProfileUpdate
CustomerOut = CustomerResponse
