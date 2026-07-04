"""Pydantic schemas for report endpoints."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class ReportSummaryOut(BaseModel):
    total_revenue: int  # in cents
    total_sessions: int
    total_hours: float  # in seconds, can convert to hours in frontend
    from_date: Optional[datetime] = None
    to_date: Optional[datetime] = None
