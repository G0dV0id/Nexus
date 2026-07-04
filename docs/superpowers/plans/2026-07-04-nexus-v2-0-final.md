# Nexus v2.0 Implementation Plan - Final (Corrected & Extended)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform Nexus into a complete venue management platform with mandatory customer flows, auto-building profiles, F&B orders, employee tracking with independent ID+PIN auth, pricing overrides, seat categories, and a dark "Command Center" UI.

**Architecture:** Extend existing FastAPI + React + SQLite stack. Add Employee (separate ID+PIN), Shift, FnbOrder, PricingOverride models. Refactor seat occupation to require customer selection. Auto-profile on checkout. F&B is independent from sessions. Seats have categories (VR, PC, Console, etc.). Dark theme UI with employee/custom**,customer mode toggle.

**Tech Stack:** FastAPI, SQLAlchemy 2.0, SQLite (WAL), React 19, Tailwind CSS, Playwright (E2E), Vitest + happy-dom, pytest

## Global Constraints

- **Phone validation:** Phone numbers must accept `< 10` digits (no minimum length enforced)
- **Customer immutability:** Auto-built profile fields are soft-locked (warning on edit)
- **Minimum session:** 1 hour minimum charge, then per-minute billing
- **Rounding:** Round UP to next whole minute for any partial minute
- **Employee auth:** Separate ID + PIN auth (not via User model). JWT with `role="employee"`.
- **Employee play mode:** When employees play, treat them the same as any walk-in customer.
- **F&B:** Independent from sessions. Paid at order time. Can be added to session later.
- **Theme:** Dark mode only, "Command Center" aesthetic
- **Seat categories:** Admin-managed. Seats can be PC, VR, Console, etc. Filterable in UI.
- **DB:** SQLite with WAL mode, local disk only

---

## Preparation: Fix Auth & Role Foundation

**Files:**
- Modify: `backend/app/models/user.py`
- Modify: `backend/app/core/dependencies.py`

**Changes:**

```python
# backend/app/models/user.py - extend UserRole
class UserRole(str, enum.Enum):
    admin = "admin"
    cashier = "cashier"
    employee = "employee"  # NEW: for JWT validation of Employee tokens

# backend/app/core/dependencies.py - optional role parameter
# require_role already uses string comparison, so this is backward-compatible
```

**Test Impact:** None. Existing tests unaffected.

- [ ] **Step 1:** Add `employee` to `UserRole` enum
- [ ] **Step 2:** Run existing tests: `cd backend && pytest app/tests/ -v`
- [ ] **Step 3:** Commit: `git add backend/app/models/user.py && git commit -m "feat(v2): extend UserRole enum with employee for auth compatibility"`

---

## Task 1: Update Customer Model & Schema

**Files:**
- Replace: `backend/app/models/customer.py`
- Replace: `backend/app/schemas/customer.py`
- Modify: `backend/app/tests/conftest.py` (update Customer fixture)
- Test: `backend/app/tests/test_customers.py`

**Interfaces:**
- Consumes: Existing `Customer` model
- Produces: Enhanced `Customer` with profile fields, `MembershipTier`, `is_walk_in`

```python
# backend/app/models/customer.py
from datetime import datetime, timezone
from sqlalchemy import String, Integer, DateTime, Text, Boolean, Float
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base
import enum

class MembershipTier(str, enum.Enum):
    bronze = "bronze"
    silver = "silver"
    gold = "gold"
    platinum = "platinum"
    vip = "vip"

class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # Contact (optional)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    dob: Mapped[str | None] = mapped_column(String(10), nullable=True)  # YYYY-MM-DD

    # Profile (auto-built, soft-locked)
    total_playtime_hrs: Mapped[float] = mapped_column(Float, default=0.0)
    total_spend: Mapped[float] = mapped_column(Float, default=0.0)
    total_visits: Mapped[int] = mapped_column(Integer, default=0)
    total_orders: Mapped[int] = mapped_column(Integer, default=0)
    last_visit: Mapped[str | None] = mapped_column(String(50), nullable=True)
    average_session_length: Mapped[float] = mapped_column(Float, default=0.0)

    # Status
    membership_tier: Mapped[str] = mapped_column(String(20), default="bronze")
    custom_tags: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    banned: Mapped[bool] = mapped_column(Boolean, default=False)
    ban_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Walk-in
    is_walk_in: Mapped[bool] = mapped_column(Boolean, default=True)

    # Meta
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
```

```python
# backend/app/schemas/customer.py
from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime

class CustomerCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    dob: Optional[str] = None
    is_walk_in: bool = True

class CustomerProfileUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    dob: Optional[str] = None
    custom_tags: Optional[str] = None
    notes: Optional[str] = None
    banned: Optional[bool] = None
    ban_reason: Optional[str] = None

class CustomerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    phone: Optional[str]
    email: Optional[str]
    dob: Optional[str]
    total_playtime_hrs: float
    total_spend: float
    total_visits: int
    total_orders: int
    last_visit: Optional[str]
    average_session_length: float
    membership_tier: str
    custom_tags: Optional[str]
    notes: Optional[str]
    banned: bool
    is_walk_in: bool
    created_at: datetime
```

- [ ] **Step 1:** Run migration: `cd backend && alembic revision --autogenerate -m "add_customer_profile_fields"`
- [ ] **Step 2:** Replace `backend/app/models/customer.py` with the new model
- [ ] **Step 3:** Replace `backend/app/schemas/customer.py` with the new schemas
- [ ] **Step 4:** Update `conftest.py` to add `phone="555-0100` when seeding Customer
- [ ] **Step 5:** Update `customers.py` router to handle new fields
- [ ] **Step 6:** Run tests: `cd backend && pytest app/tests/test_customers.py -v`
- [ ] **Step 7:** Commit: `git add backend/ && git commit -m "feat(v2): update Customer model with profile fields, membership tier, walk-in"`

---

## Task 2: Create Employee Model with ID + PIN Auth

**Files:**
- Create: `backend/app/models/employee.py`
- Create: `backend/app/schemas/employee.py`
- Create: `backend/app/routers/employees.py`
- Modify: `backend/app/main.py`
- Test: `backend/app/tests/test_employees.py`

**Interfaces:**
- Consumes: `core/security.py` (hash_pin, verify_pin, create_access_token)
- Produces: `/api/employees/login` returns JWT with `role="employee"`

**Key Design:** Employee uses `employee_id` (NOT the same as User.id) and `pin_hash`. Login returns standard JWT via `create_access_token(user_id=employee.id, role="employee")`.

```python
# backend/app/models/employee.py
from datetime import datetime, timezone
from sqlalchemy import String, DateTime, Boolean, Float
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base

class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    employee_id: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="cashier")
    hourly_rate: Mapped[float] = mapped_column(Float, default=0.0)
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    pin_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
```

**Router endpoints:**
- `POST /api/employees/login` — body `{ employee_id, pin }`, returns `{ token, role }`
- `POST /api/employees` — create (admin only)
- `GET /api/employees` — list all (admin only)
- `GET /api/employees/{id}` — get employee by ID
- `PATCH /api/employees/{id}` — update employee

- [ ] **Step 1:** Create Employee model
- [ ] **Step 2:** Create Employee schemas (create, update, response, login request/response)
- [ ] **Step 3:** Create Employee router with login endpoint using `verify_pin` + `create_access_token`
- [ ] **Step 4:** Register router in `main.py` with `prefix="/api"`
- [ ] **Step 5:** Run migration: `alembic revision --autogenerate -m "add_employee_table"`
- [ ] **Step 6:** Write tests verifying login with correct/incorrect PIN
- [ ] **Step 7:** Commit: `git add backend/ && git commit -m "feat(v2): add Employee model with ID+PIN auth and login endpoint"`

---

## Task 3: Create Shift Model & Clock-in/out Endpoints

**Files:**
- Create: `backend/app/models/shift.py`
- Create: `backend/app/schemas/shift.py`
- Modify: `backend/app/routers/employees.py` (add /clock-in, /clock-out)
- Test: `backend/app/tests/test_shifts.py`

```python
# backend/app/models/shift.py
from datetime import datetime, timezone
from sqlalchemy import Integer, DateTime, Float, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base

class Shift(Base):
    __tablename__ = "shifts"

    id: Mapped[int] = mapped_column(primary_key=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), nullable=False)
    clock_in: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    clock_out: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    hours_worked: Mapped[float | None] = mapped_column(Float, nullable=True)
    pay: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
```

**Routes on employees router:**
- `POST /api/employees/{id}/clock-in` — create new active shift (fail if already clocked in)
- `POST /api/employees/{id}/clock-out` — close shift, compute hours/pay
- `GET /api/employees/{id}/shifts` — list shifts for employee (sorted by date desc)

- [ ] **Step 1:** Create Shift model
- [ ] **Step 2:** Create Shift schemas
- [ ] **Step 3:** Add clock-in/out endpoints to employees router
- [ ] **Step 4:** Run migration
- [ ] **Step 5:** Write tests
- [ ] **Step 6:** Commit: `git add backend/ && git commit -m "feat(v2): add Shift model and clock-in/out endpoints"`

---

## Task 4: Create Seat Category Model

**Files:**
- Create: `backend/app/models/seat_category.py`
- Modify: `backend/app/models/seat.py` (add category_id)
- Create: `backend/app/routers/seat_categories.py`
- Modify: `backend/app/routers/seats.py` (get by category)
- Modify: `backend/app/schemas/seat.py` (add category field)
- Modify: `backend/app/main.py`
- Test: `backend/app/tests/test_seat_categories.py`

```python
# backend/app/models/seat_category.py
from sqlalchemy import String, Integer
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base

class SeatCategory(Base):
    __tablename__ = "seat_categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)

# backend/app/models/seat.py - add to Seat class
category_id: Mapped[int | None] = mapped_column(ForeignKey("seat_categories.id"), nullable=True)
```

**Routes:**
- `POST /api/seat-categories` — create category (admin only)
- `GET /api/seat-categories` — list all categories
- `GET /api/seat-categories/{id}/seats` — list seats in category
- `GET /api/seats` — support `?category_id` query param for filtering

- [ ] **Step 1:** Create SeatCategory model
- [ ] **Step 2:** Update Seat model with category_id
- [ ] **Step 3:** Create SeatCategory router
- [ ] **Step 4:** Update seats router to support category filtering
- [ ] **Step 5:** Run migration
- [ ] **Step 6:** Write tests
- [ ] **Step 7:** Commit: `git add backend/ && git commit -m "feat(v2): add SeatCategory model, filter seats by category"`

---

## Task 5: Enforce Mandatory Customer on Session Start + Payment Mode

**Files:**
- Modify: `backend/app/models/session.py`
- Modify: `backend/app/schemas/session.py`
- Modify: `backend/app/routers/sessions.py`
- Modify: `backend/app/tests/test_sessions.py`

**Critical: Must include `customer_id` in all session creation.**

```python
# backend/app/models/session.py
# Change:
customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False)
# Add:
payment_mode: Mapped[str | None] = mapped_column(String(20), default="cash")
```

```python
# backend/app/schemas/session.py
class SessionCreate(BaseModel):
    seat_id: int
    customer_id: int
    payment_mode: str = "cash"
```

```python
# backend/app/routers/sessions.py - in start_session
customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
if not customer:
    raise HTTPException(status_code=404, detail="Customer not found")
if customer.banned:
    raise HTTPException(status_code=403, detail="Customer is banned")
```

**Test updates needed:**
- `test_sessions.py:20` — add `customer_id` to all session creation bodies
- `test_sessions.py:35` — add `customer_id`
- `test_sessions.py:93` — add `customer_id`

- [ ] **Step 1:** Update Session model and schema
- [ ] **Step 2:** Update `start_session` to validate customer exists and not banned
- [ ] **Step 3:** Update all tests to include `customer_id`
- [ ] **Step 4:** Run tests: `cd backend && pytest app/tests/test_sessions.py -v`
- [ ] **Step 5:** Commit: `git add backend/ && git commit -m "feat(v2): mandatory customer_id and payment_mode on sessions"`

---

## Task 6: Create F&B Order Model & Endpoints (Independent from Sessions)

**Files:**
- Create: `backend/app/models/fnb_order.py`
- Create: `backend/app/schemas/fnb_order.py`
- Create: `backend/app/routers/fnb_orders.py`
- Modify: `backend/app/main.py`
- Test: `backend/app/tests/test_fnb_orders.py`

**Design:** F&B orders are paid when created (not at session checkout). Orders can optionally be linked to a session later.

```python
# backend/app/models/fnb_order.py
from datetime import datetime, timezone
from sqlalchemy import Integer, String, Float, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base

class FnbOrder(Base):
    __tablename__ = "fnb_orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False)
    session_id: Mapped[int | None] = mapped_column(ForeignKey("sessions.id"), nullable=True)
    seat_id: Mapped[int | None] = mapped_column(ForeignKey("seats.id"), nullable=True)
    items: Mapped[str] = mapped_column(Text, nullable=False)  # JSON array: [{"name": "Coke", "price": 2.50}, ...]
    total: Mapped[float] = mapped_column(Float, nullable=False)
    payment_mode: Mapped[str] = mapped_column(String(20), default="cash")
    status: Mapped[str] = mapped_column(String(20), default="completed")  # completed, refunded, pending
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
```

**Routes:**
- `POST /api/fnb-orders` — create order (paid at creation)
- `GET /api/fnb-orders/session/{session_id}` — get orders for session
- `GET /api/fnb-orders/customer/{customer_id}` — get orders for customer
- `PATCH /api/fnb-orders/{id}` — update order (e.g., link to session)
- `GET /api/fnb-orders/summary` — daily/weekly F&B summary (admin)

**Important:** When creating an F&B order, also update `customer.total_orders += 1`.

- [ ] **Step 1:** Create FnbOrder model
- [ ] **Step 2:** Create FnbOrder schemas
- [ ] **Step 3:** Create router with payment-at-creation logic
- [ ] **Step 4:** Register in main.py
- [ ] **Step 5:** Write tests
- [ ] **Step 6:** Commit: `git add backend/ && git commit -m "feat(v2): add F&B Order model with independent payment"`

---

## Task 7: Create PricingOverride Model & Endpoints

**Files:**
- Create: `backend/app/models/pricing_override.py`
- Create: `backend/app/schemas/pricing_override.py`
- Create: `backend/app/routers/pricing_overrides.py`
- Modify: `backend/app/main.py`
- Test: `backend/app/tests/test_pricing_overrides.py`

```python
# backend/app/models/pricing_override.py
from datetime import datetime, timezone
from sqlalchemy import Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base

class PricingOverride(Base):
    __tablename__ = "pricing_overrides"

    id: Mapped[int] = mapped_column(primary_key=True)
    seat_id: Mapped[int | None] = mapped_column(ForeignKey("seats.id"), nullable=True)  # NULL = all seats
    new_rate_per_minute: Mapped[int] = mapped_column(Integer, nullable=False)  # cents/min
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
```

**Routes (admin only):**
- `POST /api/pricing-overrides` — create override
- `GET /api/pricing-overrides` — list active overrides
- `DELETE /api/pricing-overrides/{id}` — remove override

**Helper function for billing:**
```python
def get_effective_rate(session, db) -> int:
    now = datetime.now(timezone.utc)
    # Seat-specific first, then global. Only one active per seat.
    for seat_id in (session.seat_id, None):
        override = db.query(PricingOverride).filter(
            PricingOverride.seat_id == seat_id,
            PricingOverride.start_time <= now,
            (PricingOverride.end_time.is_(None) | (PricingOverride.end_time > now))
        ).first()
        if override:
            return override.new_rate_per_minute
    # Fallback to settings
    settings = db.query(Settings).first()
    return settings.rate_per_minute if settings else 500
```

- [ ] **Step 1:** Create model
- [ ] **Step 2:** Create schemas
- [ ] **Step 3:** Create router (admin only)
- [ ] **Step 4:** Register in main.py
- [ ] **Step 5:** Write tests
- [ ] **Step 6:** Commit: `git add backend/ && git commit -m "feat(v2): add PricingOverride model and admin endpoints"`

---

## Task 8: Enhanced Billing (1-Hour Minimum + Membership Tiers)

**Files:**
- Modify: `backend/app/services/billing.py`

```python
# backend/app/services/billing.py

def calculate_cost(duration_seconds: int, rate_per_minute: int) -> int:
    """Return cost in cents. Applies 1-hour minimum, then per-minute with ceiling rounding."""
    if duration_seconds <= 0:
        return 0
    minutes = (duration_seconds + 59) // 60  # ceiling division
    effective_minutes = max(minutes, 60)  # 1-hour minimum
    return effective_minutes * rate_per_minute

def calculate_membership_tier(total_spend: float, total_visits: int) -> str:
    """Calculate membership tier based on spend and visits."""
    if total_spend >= 5000 or total_visits >= 100:
        return "vip"
    elif total_spend >= 2000 or total_visits >= 50:
        return "platinum"
    elif total_spend >= 500 or total_visits >= 20:
        return "gold"
    elif total_spend >= 100 or total_visits >= 5:
        return "silver"
    return "bronze"
```

**Tests to add:**
- 5-minute session with rate=100 → `60 * 100 = 6000` cents
- 65-minute session with rate=100 → `65 * 100 = 6500` cents
- 0-minute session → 0
- Tier calculation per threshold

- [ ] **Step 1:** Update billing.py
- [ ] **Step 2:** Add tests for 1-hour minimum
- [ ] **Step 3:** Add tests for membership tier calculation
- [ ] **Step 4:** Commit: `git add backend/ && git commit -m "feat(v2): enforce 1-hour minimum billing and membership tier calc"`

---

## Task 9: Checkout Flow (Auto-Build Customer Profile + Membership Tier)

**Files:**
- Modify: `backend/app/routers/sessions.py`

```python
def update_customer_profile(db: Session, session: SessionModel):
    """Auto-update customer profile on checkout."""
    from app.services.billing import calculate_membership_tier
    customer = db.query(Customer).filter(Customer.id == session.customer_id).first()
    if not customer:
        return

    duration_min = session.duration / 60 if session.duration else 0
    cost_dollars = (session.cost or 0) / 100

    customer.total_playtime_hrs += duration_min / 60
    customer.total_spend += cost_dollars
    customer.total_visits += 1
    customer.last_visit = session.end_time.isoformat() if session.end_time else None

    # Rolling average
    total_prev = customer.total_visits - 1
    if total_prev > 0:
        customer.average_session_length = (
            (customer.average_session_length * total_prev) + duration_min
        ) / customer.total_visits
    else:
        customer.average_session_length = duration_min

    customer.membership_tier = calculate_membership_tier(
        customer.total_spend, customer.total_visits
    )
```

**In checkout endpoint, after computing cost:**
```python
# Update customer profile
if session.customer_id:
    update_customer_profile(db, session)

# F&B orders already counted when created, no double-count here
```

- [ ] **Step 1:** Add `update_customer_profile` helper
- [ ] **Step 2:** Call from checkout endpoint
- [ ] **Step 3:** Write test verifying profile auto-updates on checkout
- [ ] **Step 4:** Commit: `git add backend/ && git commit -m "feat(v2): auto-build customer profile and membership tier on checkout"`

---

## Task 9b: Migration for All v2.0 Schema Changes (if using single migration)

If individual migrations were skipped, create a single comprehensive migration now.

- [ ] **Step 1:** Run `alembic revision --autogenerate -m "v2_all_models"`
- [ ] **Step 2:** Review the generated migration and fix any issues
- [ ] **Step 3:** Apply: `alembic upgrade head`

---

## Task 10: Frontend - Dark Theme Foundation

**Files:**
- Create: `frontend/src/styles/theme.ts`
- Modify: `frontend/src/index.css`
- Modify: `frontend/tailwind.config.js`

```typescript
// frontend/src/styles/theme.ts
export const theme = {
  colors: {
    bg: { primary: "#0a0a0f", secondary: "#12121a", tertiary: "#1a1a28" },
    accent: { primary: "#00d4aa", secondary: "#ff6b35" },
    text: { primary: "#e8e8ec", secondary: "#8b8b9e" },
    border: "#2a2a3a",
    status: { free: "#10b981", occupied: "#ef4444", paused: "#f59e0b" },
  },
  fonts: { sans: "'Inter', sans-serif", mono: "'JetBrains Mono', monospace" },
};
```

- [ ] **Step 1:** Create theme constants
- [ ] **Step 2:** Update tailwind.config.js with custom colors
- [ ] **Step 3:** Update global CSS with new font imports
- [ ] **Step 4:** Commit: `git add frontend/ && git commit -m "feat(v2): add Command Center dark theme foundation"`

---

## Task 11: Frontend - Create Type Definitions

**Files:**
- Create: `frontend/src/types/employee.ts`
- Create: `frontend/src/types/fnbOrder.ts`
- Create: `frontend/src/types/pricingOverride.ts`
- Create: `frontend/src/types/shift.ts`
- Create: `frontend/src/types/seatCategory.ts`
- Modify: `frontend/src/types/session.ts` (add payment_mode, customer_id)
- Modify: `frontend/src/types/customer.ts` (add profile fields)

- [ ] **Step 1:** Create all new type definition files
- [ ] **Step 2:** Update session.ts to include `customer_id: number` (required) and `payment_mode: string`
- [ ] **Step 3:** Update customer.ts with profile fields
- [ ] **Step 4:** Commit: `git add frontend/src/types/ && git commit -m "feat(v2): add TypeScript type definitions for v2.0 models"`

---

## Task 12: Frontend - AuthContext Extension (Employee Login)

**Files:**
- Modify: `frontend/src/context/AuthContext.tsx`
- Modify: `frontend/src/components/RequireAuth.tsx`

**Changes:**
- Support `mode: "employee"` in AuthContext
- Add `loginAsEmployee(employee_id, pin)` method that calls `/api/employees/login`
- Store `role: "employee"` and `mode: "employee"` in sessionStorage
- `RequireAuth` allows `role === "employee"` (not just user roles)
- Dashboard shows employee-specific navigation when mode is "employee"

- [ ] **Step 1:** Add employee login method to AuthContext
- [ ] **Step 2:** Update RequireAuth to accept employee role
- [ ] **Step 3:** Commit: `git add frontend/ && git commit -m "feat(v2): add employee login support in AuthContext"`

---

## Task 13: Frontend - DashboardModeContext (Customer/Employee Mode Toggle)

**Files:**
- Create: `frontend/src/context/DashboardModeContext.tsx`

```typescript
// frontend/src/context/DashboardModeContext.tsx
import { createContext, useContext, useState, ReactNode } from "react";

type Mode = "customer" | "employee";

const DashboardModeContext = createContext<
  { mode: Mode; setMode: (m: Mode) => void } | null
>(null);

export function DashboardModeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("customer");
  return (
    <DashboardModeContext.Provider value={{ mode, setMode }}>
      {children}
    </DashboardModeContext.Provider>
  );
}

export function useDashboardMode() {
  const ctx = useContext(DashboardModeContext);
  if (!ctx) throw new Error("useDashboardMode must be inside provider");
  return ctx;
}
```

- [ ] **Step 1:** Create DashboardModeContext
- [ ] **Step 2:** Wrap App.tsx with DashboardModeProvider
- [ ] **Step 3:** Commit

---

## Task 14: Frontend - SeatGrid + SeatCard (Command Center Layout)

**Files:**
- Modify: `frontend/src/components/SeatCard.tsx`
- Modify: `frontend/src/components/SeatGrid.tsx`
- Modify: `frontend/src/pages/DashboardPage.tsx`

**Requirements:**
- Dense grid layout (5 columns, fitting 25 seats without scrolling)
- Dark theme colors from `theme.ts`
- Status badges with color coding
- Category indicator (small icon/text for PC/VR/Console)
- Seat detail click navigates to `/seats/:id`
- Filter by category in DashboardPage
- Search/seat type filter

- [ ] **Step 1:** Update SeatCard with dark theme, hover actions, category badge
- [ ] **Step 2:** Update SeatGrid for dense 5-col layout
- [ ] **Step 3:** Update DashboardPage with category filter, new layout
- [ ] **Step 4:** Commit

---

## Task 15: Frontend - SeatDetailPage (Mandatory Customer + F&B)

**Files:**
- Create: `frontend/src/components/CustomerSelectDialog.tsx`
- Create: `frontend/src/components/WalkInForm.tsx`
- Create: `frontend/src/components/FnbOrderForm.tsx`
- Modify: `frontend/src/pages/SeatDetailPage.tsx`

**Flow:
1. If seat is free: show `CustomerSelectDialog` (search or walk-in)
2. After customer selection, create session (POST `/api/sessions` with customer_id)
3. Navigate to SeatDetailPage with session active
4. Allow F&B order creation from SeatDetailPage (independent payment)
5. Sessions controls: start, pause, resume, end (same as v1)

**Components:**

```tsx
// WalkInForm.tsx - quick customer creation
interface WalkInFormProps {
  onSubmit: (data: { name: string; phone: string; payment_mode: string }) => void;
  onCancel: () => void;
}
```

- [ ] **Step 1:** Create WalkInForm component
- [ ] **Step 2:** Create CustomerSelectDialog (search + walk-in toggle)
- [ ] **Step 3:** Create FnbOrderForm (independent from session)
- [ ] **Step 4:** Update SeatDetailPage with new flow
- [ ] **Step 5:** Commit

---

## Task 16: Frontend - EmployeePage (Clock-in/Out, Shift History)

**Files:**
- Create: `frontend/src/pages/EmployeePage.tsx`

**Requirements:**
- Employee login section (or auto-detect if logged in as employee)
- Clock-in/Clock-out buttons
- Active shift display (if clocked in)
- Shift history table for the employee
- For admin: view all employees and their shifts

- [ ] **Step 1:** Create EmployeePage with clock-in/out
- [ ] **Step 2:** Connect to `/api/employees/{id}/clock-in` and clock-out
- [ ] **Step 3:** Fetch and display shift history
- [ ] **Step 4:** Commit

---

## Task 17: Frontend - CustomersPage (Updated with Profile Stats)

**Files:**
- Modify: `frontend/src/pages/CustomersPage.tsx`

**Requirements:**
- Search by name or phone
- Display customer card with profile stats (total visits, spend, tier, etc.)
- Walk-in quick creation (reuse WalkInForm)
- Profile detail view modal (read-only for auto fields)
- Soft-locked fields with warning icon

- [ ] **Step 1:** Update CustomersPage with profile stats display
- [ ] **Step 2:** Add profile detail modal
- [ ] **Step 3:** Add walk-in creation from customer page
- [ ] **Step 4:** Commit

---

## Task 18: Frontend - Admin Pages

**New Pages:**
- `frontend/src/pages/Admin/PricingOverridesPage.tsx` (admin only)
- `frontend/src/pages/Admin/SeatCategoriesPage.tsx` (admin only)
- `frontend/src/pages/Admin/EmployeesPage.tsx` (admin only)

**Requirements:**
- PricingOverrides: create/edit/delete overrides, view active status
- SeatCategories: CRUD for seat categories, assign seats to categories
- Employees: CRUD for employees, walk-in payment details, shift data per employee

- [ ] **Step 1:** Create PricingOverridesPage
- [ ] **Step 2:** Create SeatCategoriesPage
- [ ] **Step 3:** Create EmployeesPage
- [ ] **Step 4:** Add routes in App.tsx with admin-only guards
- [ ] **Step 5:** Commit

---

## Task 19: Frontend - App.tsx + Route Updates

**Files:**
- Modify: `frontend/src/App.tsx`

**New Routes:**
- `/employee` — EmployeePage
- `/admin/pricing-overrides` — PricingOverridesPage (admin only)
- `/admin/seat-categories` — SeatCategoriesPage (admin only)
- `/admin/employees` — EmployeesPage (admin only)

- [ ] **Step 1:** Update App.tsx with new routes
- [ ] **Step 2:** Add navigation links in DashboardPage header
- [ ] **Step 3:** Commit

---

## Task 20: E2E Tests for v2.0

**Files:**
- Create: `e2e/walkin.spec.ts`
- Create: `e2e/fnb.spec.ts`
- Create: `e2e/employee.spec.ts`
- Create: `e2e/seat-category.spec.ts`
- Modify: `e2e/helpers.ts` (add employee login helper)

**Test Coverage:**
1. **Walk-in flow:** Click free seat -> walk-in form -> session starts -> navigate to seat detail
2. **F&B order:** Create F&B order from seat detail -> verify payment -> check customer orders
3. **Employee clock-in:** Login as employee -> clock-in -> verify shift active -> clock-out
4. **Seat categories:** Create category -> assign seats -> filter by category in dashboard
5. **Mandatory customer:** Try to start session without customer_id -> expect error

- [ ] **Step 1:** Write walk-in E2E test
- [ ] **Step 2:** Write F&B order E2E test
- [ ] **Step 3:** Write employee clock-in E2E test
- [ ] **Step 4:** Run all E2E tests: `npx playwright test --workers=1`
- [ ] **Step 5:** Commit

---

## Task 21: Final Integration & Test Suite

- [ ] **Step 1:** Run backend tests: `cd backend && pytest app/tests/ -v`
- [ ] **Step 2:** Run frontend unit tests: `cd frontend && npm run test`
- [ ] **Step 3:** Run E2E tests: `cd e2e && npx playwright test --workers=1`
- [ ] **Step 4:** Manual verification: walk-in, session, F&B, employee clock-in/out
- [ ] **Step 5:** Final commit: `git add -A && git commit -m "feat(v2): Nexus Venue Management Platform v2.0 Complete"`
- [ ] **Step 6:** Update CHANGELOG or add release notes

---

## Spec Coverage Checklist

| Spec Requirement | Task(s) | Status |
|---|---|---|
| Mandatory customer on seat occupation | Task 5 | Planned |
| Walk-in quick-create (< 10 digit phone) | Task 14 | Planned |
| Auto-building customer profiles | Task 9 | Planned |
| 1-hour minimum + per-minute after | Task 8 | Planned |
| Employee auth with unique ID + PIN | Task 2 | Planned |
| Employee play mode (treated as customer) | Global Constraints | Documented |
| F&B orders (independent from sessions) | Task 6 | Planned |
| F&B paid at order time | Task 6 | Planned |
| Admin pricing override | Task 7 | Planned |
| Seat categories (PC, VR, Console) | Task 4 | Planned |
| Dark "Command Center" theme | Task 10 | Planned |
| Employee Mode / Customer Mode toggle | Task 13 | Planned |
| Membership tier auto-calculation | Task 8 | Planned |

---

## Execution Handoff

**Plan saved to:** `docs/superpowers/plans/2026-07-04-nexus-v2-0-final.md`

**Two execution options:**

**1. Subagent-Driven (recommended)** - Fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session, batch execution with checkpoints

**Which approach do you prefer?**
