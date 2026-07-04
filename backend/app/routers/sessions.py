"""Session router - start, pause, resume, checkout."""
import logging
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.customer import Customer
from app.models.seat import Seat, SeatStatus as SeatStatusEnum
from app.models.session import Session as SessionModel, SessionStatus
from app.models.settings import Settings
from app.models.pricing_override import PricingOverride
from app.models.seat_category import SeatCategory
from app.schemas.session import SessionCreate, SessionOut
from app.services.billing import calculate_cost
from app.services.pdf import generate_receipt
from app.ws.connection_manager import manager

router = APIRouter(prefix="/sessions", tags=["sessions"])
logger = logging.getLogger(__name__)


def _tz_safe_diff(now: datetime, then: datetime) -> int:
    """Return total seconds between two datetimes (SQLite-naive safe)."""
    if now.tzinfo is not None and then.tzinfo is None:
        now = now.replace(tzinfo=None)  # drop tzinfo for SQLite compatibility
    return int((now - then).total_seconds())


@router.post("", response_model=SessionOut)
def start_session(
    payload: SessionCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    # Validate customer exists and is not banned
    if payload.customer_id:
        customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
        if customer.banned:
            raise HTTPException(status_code=403, detail="Customer is banned")
    else:
        raise HTTPException(status_code=400, detail="customer_id is required")

    seat = db.query(Seat).filter(Seat.id == payload.seat_id).first()
    if not seat:
        raise HTTPException(status_code=404, detail="Seat not found")
    if seat.status != SeatStatusEnum.free:
        raise HTTPException(
            status_code=400, detail=f"Seat {seat.name} is {seat.status.value}"
        )

    now = datetime.now(timezone.utc)
    session = SessionModel(
        seat_id=payload.seat_id,
        customer_id=payload.customer_id,
        start_time=now,
        status=SessionStatus.active,
    )

    seat.status = SeatStatusEnum.occupied
    db.add(session)
    db.commit()
    db.refresh(session)
    manager.broadcast_later({"type": "seat_update", "seat_id": seat.id, "status": str(seat.status)})
    logger.info("Session started: id=%s seat_id=%s", session.id, seat.id)
    return session


@router.post("/{session_id}/pause", response_model=SessionOut)
def pause_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    session = db.query(SessionModel).filter(SessionModel.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status != SessionStatus.active:
        raise HTTPException(status_code=400, detail=f"Session is {session.status.value}")

    now = datetime.now(timezone.utc)
    session.status = SessionStatus.paused
    session.paused_at = now

    seat = db.query(Seat).filter(Seat.id == session.seat_id).first()
    if seat:
        seat.status = SeatStatusEnum.paused

    db.commit()
    db.refresh(session)
    manager.broadcast_later({"type": "seat_update", "seat_id": seat.id, "status": str(seat.status)})
    logger.info("Session session_pausend: id=%s seat_id=%s", session.id, seat.id)
    return session


@router.post("/{session_id}/resume", response_model=SessionOut)
def resume_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    session = db.query(SessionModel).filter(SessionModel.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status != SessionStatus.paused:
        raise HTTPException(status_code=400, detail="Session is not paused")

    if session.paused_at:
        now = datetime.now(timezone.utc)
        paused_duration = _tz_safe_diff(now, session.paused_at)
        session.paused_seconds_total += max(0, paused_duration)
        session.paused_at = None

    session.status = SessionStatus.active

    seat = db.query(Seat).filter(Seat.id == session.seat_id).first()
    if seat:
        seat.status = SeatStatusEnum.occupied

    db.commit()
    db.refresh(session)
    manager.broadcast_later({"type": "seat_update", "seat_id": seat.id, "status": str(seat.status)})
    logger.info("Session session_resumed: id=%s seat_id=%s", session.id, seat.id)
    return session


@router.post("/{session_id}/checkout", response_model=SessionOut)
def checkout_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    session = db.query(SessionModel).filter(SessionModel.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status not in (SessionStatus.active, SessionStatus.paused):
        raise HTTPException(status_code=400, detail="Session cannot be checked out")

    now = datetime.now(timezone.utc)

    if session.status == SessionStatus.paused and session.paused_at:
        paused_duration = _tz_safe_diff(now, session.paused_at)
        session.paused_seconds_total += max(0, paused_duration)
        session.paused_at = None

    total_elapsed = _tz_safe_diff(now, session.start_time)
    session.duration = max(0, total_elapsed - session.paused_seconds_total)

    settings = db.query(Settings).first()
    rate_per_minute = settings.rate_per_minute if settings else 500

    # Get customer tier for billing
    customer_tier = "bronze"
    if session.customer_id:
        customer = db.query(Customer).filter(Customer.id == session.customer_id).first()
        if customer:
            customer_tier = customer.membership_tier or "bronze"

    # Check for active pricing override
    override_rate = None
    now = datetime.now(timezone.utc)
    active_override = db.query(PricingOverride).filter(
        PricingOverride.seat_id == session.seat_id,
        PricingOverride.start_time <= now,
        (PricingOverride.end_time == None) | (PricingOverride.end_time >= now),
    ).first()
    if active_override:
        override_rate = active_override.new_rate_per_minute

    # Get seat category multiplier
    seat_obj = db.query(Seat).filter(Seat.id == session.seat_id).first()
    category_multiplier = 1.0
    if seat_obj and seat_obj.category_id:
        category = db.query(SeatCategory).filter(SeatCategory.id == seat_obj.category_id).first()
        if category:
            category_multiplier = category.rate_multiplier or 1.0

    # Production: 1-hour minimum billing (3600 seconds)
    session.cost = calculate_cost(
        session.duration, rate_per_minute, customer_tier,
        minimum_duration=3600,
        override_rate=override_rate,
        category_multiplier=category_multiplier,
    )
    session.rate_applied = override_rate if override_rate is not None else rate_per_minute

    session.end_time = now
    session.status = SessionStatus.completed

    seat = db.query(Seat).filter(Seat.id == session.seat_id).first()
    if seat:
        seat.status = SeatStatusEnum.free

    if session.customer_id:
        customer = db.query(Customer).filter(Customer.id == session.customer_id).first()
        if customer:
            duration_hours = session.duration / 3600.0
            customer.total_playtime_hrs = (customer.total_playtime_hrs or 0.0) + duration_hours
            customer.total_spend = (customer.total_spend or 0.0) + (session.cost or 0.0)
            old_visits = (customer.total_visits or 0)
            customer.total_visits = old_visits + 1
            # Update average session length (in hours)
            if old_visits > 0:
                old_avg = customer.average_session_length or 0.0
                customer.average_session_length = ((old_avg * old_visits) + duration_hours) / customer.total_visits
            else:
                customer.average_session_length = duration_hours
            customer.last_visit = session.end_time.isoformat() if session.end_time else now.isoformat()
    db.commit()
    db.refresh(session)
    seat_after = db.query(Seat).filter(Seat.id == session.seat_id).first()
    if seat_after:
        manager.broadcast_later({"type": "seat_update", "seat_id": seat_after.id, "status": str(seat_after.status)})
    logger.info("Session checked out: id=%s seat_id=%s duration=%ss cost=%s", session.id, session.seat_id, session.duration, session.cost)
    return session


@router.get("/{session_id}", response_model=SessionOut)
def get_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    session = db.query(SessionModel).filter(SessionModel.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.get("", response_model=List[SessionOut])
def list_sessions(
    status: Optional[str] = None,
    seat_id: Optional[int] = None,
    customer_id: Optional[int] = None,
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    query = db.query(SessionModel)

    if status:
        query = query.filter(SessionModel.status == status)
    if seat_id:
        query = query.filter(SessionModel.seat_id == seat_id)
    if customer_id:
        query = query.filter(SessionModel.customer_id == customer_id)
    if from_date:
        query = query.filter(SessionModel.start_time >= from_date)
    if to_date:
        query = query.filter(SessionModel.start_time <= to_date)

    sessions = query.order_by(desc(SessionModel.start_time)).offset(offset).limit(limit).all()
    return sessions


@router.get("/{session_id}/receipt")
def download_receipt(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    session = db.query(SessionModel).filter(SessionModel.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status != SessionStatus.completed:
        raise HTTPException(status_code=400, detail="Receipt only available for completed sessions")

    seat = db.query(Seat).filter(Seat.id == session.seat_id).first()
    seat_name = seat.name if seat else f"Seat-{session.seat_id}"

    customer_name = None
    if session.customer_id:
        customer = db.query(Customer).filter(Customer.id == session.customer_id).first()
        if customer:
            customer_name = customer.name

    rate = session.rate_applied or 500
    pdf_buffer = generate_receipt(session, seat_name, customer_name, rate)

    filename = f"receipt_session_{session.id}.pdf"
    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
