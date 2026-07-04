"""Seat category router for Nexus - categorizes seats (PC, VR, Console, etc.)."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.seat_category import SeatCategory
from app.schemas.seat_category import SeatCategoryCreate, SeatCategoryOut, SeatCategoryUpdate

router = APIRouter(prefix="/seat-categories", tags=["seat-categories"])


@router.post("", response_model=SeatCategoryOut, status_code=status.HTTP_201_CREATED)
def create_seat_category(
    data: SeatCategoryCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    db_category = SeatCategory(
        name=data.name,
        description=data.description,
        base_rate=data.base_rate,
        rate_multiplier=data.rate_multiplier,
    )
    db.add(db_category)
    db.commit()
    db.refresh(db_category)
    return db_category


@router.get("", response_model=List[SeatCategoryOut])
def list_seat_categories(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return db.query(SeatCategory).all()


@router.get("/{category_id}", response_model=SeatCategoryOut)
def get_seat_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    category = db.query(SeatCategory).filter(SeatCategory.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Seat category not found")
    return category


@router.patch("/{category_id}", response_model=SeatCategoryOut)
def update_seat_category(
    category_id: int,
    data: SeatCategoryUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    category = db.query(SeatCategory).filter(SeatCategory.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Seat category not found")

    if data.name is not None:
        category.name = data.name
    if data.description is not None:
        category.description = data.description
    if data.base_rate is not None:
        category.base_rate = data.base_rate
    if data.rate_multiplier is not None:
        category.rate_multiplier = data.rate_multiplier

    db.commit()
    db.refresh(category)
    return category


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_seat_category(
    category_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    category = db.query(SeatCategory).filter(SeatCategory.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Seat category not found")
    db.delete(category)
    db.commit()
    return None
