"""Pydantic schemas for F&B order endpoints."""
from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, field_validator


class FnbOrderItem(BaseModel):
    name: str
    quantity: int
    unit_price: float


class FnbOrderCreate(BaseModel):
    customer_id: int
    session_id: Optional[int] = None
    seat_id: Optional[int] = None
    items: List[FnbOrderItem]
    payment_mode: str = "cash"


class FnbOrderUpdate(BaseModel):
    session_id: Optional[int] = None
    seat_id: Optional[int] = None
    items: Optional[List[FnbOrderItem]] = None
    payment_mode: Optional[str] = None
    status: Optional[str] = None


class FnbOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    customer_id: int
    session_id: Optional[int]
    seat_id: Optional[int]
    items: list
    total: float
    payment_mode: str
    status: str
    created_at: datetime

    @field_validator('items', mode='before')
    @classmethod
    def _parse_items(cls, v):
        import json
        if isinstance(v, str):
            try:
                return json.loads(v)
            except Exception:
                return []
        return v
