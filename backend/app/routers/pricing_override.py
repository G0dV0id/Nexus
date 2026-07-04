"""Pricing override router - admin-managed rate adjustments."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.pricing_override import PricingOverride
from app.schemas.pricing_override import PricingOverrideCreate, PricingOverrideOut, PricingOverrideUpdate

router = APIRouter(prefix="/pricing-overrides", tags=["pricing-overrides"])


@router.post("", response_model=PricingOverrideOut, status_code=status.HTTP_201_CREATED)
def create_pricing_override(
    data: PricingOverrideCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    db_override = PricingOverride(
        seat_id=data.seat_id,
        new_rate_per_minute=data.new_rate_per_minute,
        description=data.description,
        start_time=data.start_time,
        end_time=data.end_time,
    )
    db.add(db_override)
    db.commit()
    db.refresh(db_override)
    return db_override


@router.get("", response_model=List[PricingOverrideOut])
def list_pricing_overrides(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return db.query(PricingOverride).all()


@router.get("/{override_id}", response_model=PricingOverrideOut)
def get_pricing_override(
    override_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    override = db.query(PricingOverride).filter(PricingOverride.id == override_id).first()
    if not override:
        raise HTTPException(status_code=404, detail="Pricing override not found")
    return override


@router.patch("/{override_id}", response_model=PricingOverrideOut)
def update_pricing_override(
    override_id: int,
    data: PricingOverrideUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    override = db.query(PricingOverride).filter(PricingOverride.id == override_id).first()
    if not override:
        raise HTTPException(status_code=404, detail="Pricing override not found")

    if data.seat_id is not None:
        override.seat_id = data.seat_id
    if data.new_rate_per_minute is not None:
        override.new_rate_per_minute = data.new_rate_per_minute
    if data.description is not None:
        override.description = data.description
    if data.start_time is not None:
        override.start_time = data.start_time
    if data.end_time is not None:
        override.end_time = data.end_time

    db.commit()
    db.refresh(override)
    return override


@router.delete("/{override_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pricing_override(
    override_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    override = db.query(PricingOverride).filter(PricingOverride.id == override_id).first()
    if not override:
        raise HTTPException(status_code=404, detail="Pricing override not found")
    db.delete(override)
    db.commit()
    return None
