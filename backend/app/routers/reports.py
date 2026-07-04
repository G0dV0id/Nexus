"""Reports router for admin-only summary and analytics endpoints."""
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_role
from app.db.session import get_db
from app.models.session import Session as SessionModel, SessionStatus
from app.models.user import UserRole
from app.schemas.reports import ReportSummaryOut

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/summary", response_model=ReportSummaryOut)
def get_summary(
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role(UserRole.admin)),
):
    """Return total revenue, total sessions, and total hours for completed sessions.

    If from_date and/or to_date are provided, filters to sessions whose
    start_time falls within that range (inclusive).
    """
    query = db.query(SessionModel).filter(SessionModel.status == SessionStatus.completed)

    if from_date:
        query = query.filter(SessionModel.start_time >= from_date)
    if to_date:
        # Make to_date inclusive by extending to end of the day
        # If it's just a date, add 23:59:59
        if to_date.hour == 0 and to_date.minute == 0 and to_date.second == 0:
            from datetime import timedelta
            inclusive_to = to_date + timedelta(days=1) - timedelta(seconds=1)
            query = query.filter(SessionModel.start_time <= inclusive_to)
        else:
            query = query.filter(SessionModel.start_time <= to_date)

    total_sessions = query.count()
    total_revenue = (
        db.query(func.coalesce(func.sum(SessionModel.cost), 0))
        .filter(SessionModel.status == SessionStatus.completed)
    )
    if from_date:
        total_revenue = total_revenue.filter(SessionModel.start_time >= from_date)
    if to_date:
        if to_date.hour == 0 and to_date.minute == 0 and to_date.second == 0:
            from datetime import timedelta
            inclusive_to = to_date + timedelta(days=1) - timedelta(seconds=1)
            total_revenue = total_revenue.filter(SessionModel.start_time <= inclusive_to)
        else:
            total_revenue = total_revenue.filter(SessionModel.start_time <= to_date)
    total_revenue = total_revenue.scalar() or 0

    total_hours_seconds = (
        db.query(func.coalesce(func.sum(SessionModel.duration), 0))
        .filter(SessionModel.status == SessionStatus.completed)
    )
    if from_date:
        total_hours_seconds = total_hours_seconds.filter(SessionModel.start_time >= from_date)
    if to_date:
        if to_date.hour == 0 and to_date.minute == 0 and to_date.second == 0:
            from datetime import timedelta
            inclusive_to = to_date + timedelta(days=1) - timedelta(seconds=1)
            total_hours_seconds = total_hours_seconds.filter(SessionModel.start_time <= inclusive_to)
        else:
            total_hours_seconds = total_hours_seconds.filter(SessionModel.start_time <= to_date)
    total_hours = total_hours_seconds.scalar() or 0

    return ReportSummaryOut(
        total_revenue=total_revenue,
        total_sessions=total_sessions,
        total_hours=total_hours,
        from_date=from_date,
        to_date=to_date,
    )
