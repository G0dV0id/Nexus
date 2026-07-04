"""Pydantic schemas for employee endpoints."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict


class EmployeeCreate(BaseModel):
    name: str
    employee_id: str
    pin: str
    role: str = "cashier"
    hourly_rate: float = 0.0
    phone: Optional[str] = None
    active: bool = True


class EmployeeUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    hourly_rate: Optional[float] = None
    phone: Optional[str] = None
    active: Optional[bool] = None


class EmployeeLoginRequest(BaseModel):
    employee_id: str
    pin: str


class EmployeeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    employee_id: str
    role: str
    hourly_rate: float
    phone: Optional[str]
    active: bool
    created_at: datetime


class EmployeeLoginResponse(BaseModel):
    token: str
    role: str = "employee"
