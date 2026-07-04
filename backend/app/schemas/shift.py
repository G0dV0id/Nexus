"""Pydantic schemas for shift endpoints."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class ShiftOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int
    clock_in: datetime
    clock_out: Optional[datetime]
    hours_worked: Optional[float]
    pay: Optional[float]
    created_at: datetime
