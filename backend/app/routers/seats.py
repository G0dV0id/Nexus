"""Seat router — list all seats; admin CRUD; agent commands."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status as http_status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_role
from app.core.agent_auth import issue_agent_token as _issue_agent_token
from app.db.session import get_db
from app.models.seat import Seat
from app.models.session import Session as SessionModel, SessionStatus
from app.models.user import UserRole
from app.schemas.seat import SeatCreate, SeatOut, SeatUpdate
from app.ws.connection_manager import manager

router = APIRouter(prefix="/seats", tags=["seats"])


@router.get("", response_model=List[SeatOut])
def list_seats(db: Session = Depends(get_db)):
    return db.query(Seat).all()


@router.get("/{seat_id}", response_model=SeatOut)
def get_seat(
    seat_id: int,
    db: Session = Depends(get_db),
):
    seat = db.query(Seat).filter(Seat.id == seat_id).first()
    if not seat:
        raise HTTPException(status_code=404, detail="Seat not found")
    return seat


@router.post("", response_model=SeatOut)
def create_seat(
    payload: SeatCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role(UserRole.admin)),
):
    seat = Seat(name=payload.name, ip_address=payload.ip_address, category_id=payload.category_id)
    db.add(seat)
    db.commit()
    db.refresh(seat)
    manager.broadcast_later({"type": "seat_update", "seat_id": seat.id, "status": str(seat.status)})
    return seat


@router.patch("/{seat_id}", response_model=SeatOut)
def update_seat(
    seat_id: int,
    payload: SeatUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role(UserRole.admin)),
):
    seat = db.query(Seat).filter(Seat.id == seat_id).first()
    if not seat:
        raise HTTPException(status_code=404, detail="Seat not found")

    if payload.name is not None:
        seat.name = payload.name
    if payload.ip_address is not None:
        seat.ip_address = payload.ip_address
    if payload.category_id is not None:
        seat.category_id = payload.category_id

    db.commit()
    db.refresh(seat)
    manager.broadcast_later({"type": "seat_update", "seat_id": seat.id, "status": str(seat.status)})
    return seat


@router.delete("/{seat_id}")
def delete_seat(
    seat_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role(UserRole.admin)),
):
    seat = db.query(Seat).filter(Seat.id == seat_id).first()
    if not seat:
        raise HTTPException(status_code=404, detail="Seat not found")

    deleted_id = seat.id
    db.delete(seat)
    db.commit()
    manager.broadcast_later({"type": "seat_update", "seat_id": deleted_id})
    return {"detail": "Seat deleted"}


# ─── Agent Token & Commands ─────────────────────────────────────────────

class _CmdPayload(BaseModel):
    action: str


@router.post("/{seat_id}/command")
def send_command(
    seat_id: int,
    payload: _CmdPayload,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    """Send a remote PC command to the agent on a seat.
    Actions: lock, unlock, restart.
    """
    seat = db.query(Seat).filter(Seat.id == seat_id).first()
    if not seat:
        raise HTTPException(status_code=404, detail="Seat not found")

    if payload.action not in {"lock", "unlock", "restart"}:
        raise HTTPException(status_code=400, detail="Invalid action")

    conn_id = manager.get_agent_conn_id(seat_id)
    if not conn_id:
        raise HTTPException(status_code=400, detail="No agent connected for this seat")

    manager.send_to_agent_later(seat_id, {"type": "command", "action": payload.action, "seat_id": seat_id})
    return {"detail": f"Command {payload.action} queued"}


@router.post("/{seat_id}/agent-token")
def issue_agent_token(
    seat_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(require_role(UserRole.admin)),
):
    """Generate a new JWT agent token for a seat. Returns the raw token once."""
    seat = db.query(Seat).filter(Seat.id == seat_id).first()
    if not seat:
        raise HTTPException(status_code=404, detail="Seat not found")

    token = _issue_agent_token(seat_id)
    seat.agent_token_hash = token
    db.commit()

    return {"token": token, "seat_id": seat_id}
