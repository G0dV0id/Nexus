"""Pydantic schemas for seat category endpoints."""
from typing import Optional
from pydantic import BaseModel, ConfigDict


class SeatCategoryCreate(BaseModel):
    name: str
    description: Optional[str] = None
    base_rate: int = 500  # cents per minute
    rate_multiplier: float = 1.0


class SeatCategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    base_rate: int
    rate_multiplier: float


class SeatCategoryUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    base_rate: Optional[int] = None
    rate_multiplier: Optional[float] = None
