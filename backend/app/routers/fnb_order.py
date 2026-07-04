"""F&B order router - independent food and beverage orders."""
import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.fnb_order import FnbOrder
from app.models.customer import Customer
from app.schemas.fnb_order import FnbOrderCreate, FnbOrderOut, FnbOrderUpdate

router = APIRouter(prefix="/fnb-orders", tags=["fnb-orders"])


@router.post("", response_model=FnbOrderOut, status_code=status.HTTP_201_CREATED)
def create_fnb_order(
    data: FnbOrderCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    total = sum(item.quantity * item.unit_price for item in data.items)
    db_order = FnbOrder(
        customer_id=data.customer_id,
        session_id=data.session_id,
        seat_id=data.seat_id,
        items=json.dumps([item.model_dump() for item in data.items]),
        total=total,
        payment_mode=data.payment_mode,
    )
    db.add(db_order)
    db.commit()
    db.refresh(db_order)

    # Increment total_orders on customer profile
    customer = db.query(Customer).filter(Customer.id == data.customer_id).first()
    if customer:
        customer.total_orders = (customer.total_orders or 0) + 1
        db.commit()
        db.refresh(customer)

    return db_order


@router.get("", response_model=List[FnbOrderOut])
def list_fnb_orders(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return db.query(FnbOrder).all()


@router.get("/{order_id}", response_model=FnbOrderOut)
def get_fnb_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    order = db.query(FnbOrder).filter(FnbOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.patch("/{order_id}", response_model=FnbOrderOut)
def update_fnb_order(
    order_id: int,
    data: FnbOrderUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    order = db.query(FnbOrder).filter(FnbOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    if data.items is not None:
        order.items = json.dumps([item.model_dump() for item in data.items])
        order.total = sum(item.quantity * item.unit_price for item in data.items)
    if data.payment_mode is not None:
        order.payment_mode = data.payment_mode
    if data.status is not None:
        order.status = data.status
    if data.session_id is not None:
        order.session_id = data.session_id
    if data.seat_id is not None:
        order.seat_id = data.seat_id

    db.commit()
    db.refresh(order)
    return order


@router.delete("/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_fnb_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    order = db.query(FnbOrder).filter(FnbOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    db.delete(order)
    db.commit()
    return None
