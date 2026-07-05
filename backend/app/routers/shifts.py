"""Shift router for Nexus - employee shift tracking."""
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.shift import Shift
from app.models.employee import Employee
from app.schemas.shift import ShiftOut

router = APIRouter(prefix="/shifts", tags=["shifts"])


class ClockInRequest(BaseModel):
    employee_id: int


class ClockOutRequest(BaseModel):
    employee_id: int


class ShiftUpdate(BaseModel):
    clock_in: Optional[datetime] = None
    clock_out: Optional[datetime] = None
    hours_worked: Optional[float] = None
    pay: Optional[float] = None


@router.post("/clock-in", response_model=ShiftOut, status_code=status.HTTP_201_CREATED)
def clock_in(
    data: ClockInRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    # Validate employee exists
    employee = db.query(Employee).filter(Employee.id == data.employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    # Check if there's an open shift
    open_shift = db.query(Shift).filter(
        Shift.employee_id == data.employee_id,
        Shift.clock_out.is_(None),
    ).first()
    if open_shift:
        raise HTTPException(status_code=400, detail="Employee already clocked in")

    db_shift = Shift(employee_id=data.employee_id, clock_in=datetime.now(timezone.utc))
    db.add(db_shift)
    db.commit()
    db.refresh(db_shift)
    return db_shift


@router.post("/clock-out", response_model=ShiftOut)
def clock_out(
    data: ClockOutRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    # Validate employee exists before clocking out
    employee = db.query(Employee).filter(Employee.id == data.employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    shift = db.query(Shift).filter(
        Shift.employee_id == data.employee_id,
        Shift.clock_out.is_(None),
    ).first()
    if not shift:
        raise HTTPException(status_code=400, detail="No open shift found")

    now = datetime.now(timezone.utc)
    shift.clock_out = now

    # Calculate hours_worked and pay
    if shift.clock_in:
        clock_in = shift.clock_in
        # SQLite returns naive datetimes; drop tzinfo from `now` for compatibility
        if now.tzinfo is not None and clock_in.tzinfo is None:
            now = now.replace(tzinfo=None)
        delta = now - clock_in
        shift.hours_worked = round(delta.total_seconds() / 3600.0, 2)

        # Get employee hourly rate for pay calculation
        employee = db.query(Employee).filter(Employee.id == data.employee_id).first()
        if employee and employee.hourly_rate:
            shift.pay = round(shift.hours_worked * employee.hourly_rate, 2)

    db.commit()
    db.refresh(shift)
    return shift


@router.get("", response_model=List[ShiftOut])
def list_shifts(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return db.query(Shift).all()


@router.get("/{shift_id}", response_model=ShiftOut)
def get_shift(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    shift = db.query(Shift).filter(Shift.id == shift_id).first()
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")
    return shift


@router.patch("/{shift_id}", response_model=ShiftOut)
def update_shift(
    shift_id: int,
    data: ShiftUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    shift = db.query(Shift).filter(Shift.id == shift_id).first()
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")

    if data.clock_in is not None:
        shift.clock_in = data.clock_in
    if data.clock_out is not None:
        shift.clock_out = data.clock_out
    if data.hours_worked is not None:
        shift.hours_worked = data.hours_worked
    if data.pay is not None:
        shift.pay = data.pay

    db.commit()
    db.refresh(shift)
    return shift


@router.delete("/{shift_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_shift(
    shift_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    shift = db.query(Shift).filter(Shift.id == shift_id).first()
    if not shift:
        raise HTTPException(status_code=404, detail="Shift not found")
    db.delete(shift)
    db.commit()
    return None
