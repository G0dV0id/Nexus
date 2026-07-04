"""Employee router for Nexus - employee CRUD and authentication."""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import hash_pin, verify_pin, create_access_token
from app.db.session import get_db
from app.core.dependencies import get_current_user
from app.models.employee import Employee
from app.schemas.employee import (
    EmployeeCreate,
    EmployeeUpdate,
    EmployeeResponse,
    EmployeeLoginRequest,
    EmployeeLoginResponse,
)

router = APIRouter(prefix="/employees", tags=["employees"])


@router.post("", response_model=EmployeeResponse, status_code=status.HTTP_201_CREATED)
def create_employee(
    data: EmployeeCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    existing = db.query(Employee).filter(Employee.employee_id == data.employee_id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Employee ID already exists")
    db_employee = Employee(
        name=data.name,
        employee_id=data.employee_id,
        pin_hash=hash_pin(data.pin),
        role=data.role,
        hourly_rate=data.hourly_rate,
        phone=data.phone,
        active=data.active,
    )
    db.add(db_employee)
    db.commit()
    db.refresh(db_employee)
    return db_employee


@router.get("", response_model=List[EmployeeResponse])
def list_employees(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return db.query(Employee).all()


@router.get("/{employee_db_id}", response_model=EmployeeResponse)
def get_employee(
    employee_db_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    employee = db.query(Employee).filter(Employee.id == employee_db_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee


@router.patch("/{employee_db_id}", response_model=EmployeeResponse)
def update_employee(
    employee_db_id: int,
    data: EmployeeUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    employee = db.query(Employee).filter(Employee.id == employee_db_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    if data.name is not None:
        employee.name = data.name
    if data.role is not None:
        employee.role = data.role
    if data.hourly_rate is not None:
        employee.hourly_rate = data.hourly_rate
    if data.phone is not None:
        employee.phone = data.phone
    if data.active is not None:
        employee.active = data.active

    db.commit()
    db.refresh(employee)
    return employee


@router.post("/login", response_model=EmployeeLoginResponse)
def login_employee(
    data: EmployeeLoginRequest,
    db: Session = Depends(get_db),
):
    employee = db.query(Employee).filter(
        Employee.employee_id == data.employee_id,
        Employee.active == True,
    ).first()
    if not employee or not verify_pin(data.pin, employee.pin_hash):
        raise HTTPException(status_code=401, detail="Invalid employee ID or PIN")

    token = create_access_token(user_id=employee.id, role="employee")
    return {"token": token, "role": "employee"}
