# Nexus v2.0 Implementation Plan (Corrected)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform Nexus from seat timer into a complete venue management platform with mandatory customer flows, auto-building profiles, F&B orders, employee tracking with independent PIN auth, pricing overrides, and a dark "Command Center" UI.

**Architecture:** Extend existing FastAPI + React + SQLite stack. Add Employee (separate PIN), Shift, FnbOrder, PricingOverride models. Refactor seat occupation to require customer selection. Auto-profile updates on checkout. Dark theme UI with employee/customer mode toggle.

**Tech Stack:** FastAPI, SQLAlchemy 2.0, SQLite (WAL), React 19, Tailwind CSS, Playwright (E2E), Vitest + happy-dom, pytest

## Global Constraints

- **Phone validation:** Phone numbers must accept `< 10` digits (no minimum length enforced)
- **Customer immutability:** Auto-built profile fields are soft-locked (warning on edit)
- **Minimum session:** 1 hour minimum charge, then per-minute billing
- **Rounding:** Round UP to next whole minute for any partial minute
- **Employee auth:** Separate PIN-based auth (not via User model), reusable security utils
- **Employee mode:** Clock-in/out only, no complex payroll
- **Theme:** Dark mode only, "Command Center" aesthetic
- **F&B:** Free-form items (name + price), not pre-cataloged
- **DB:** SQLite with WAL mode, local disk only

---

## File Map

```
backend/
  app/models/
    customer.py          # MODIFY: profile fields, membership tier, email, dob, is_walk_in
    employee.py          # NEW: Employee model with pin_hash
    shift.py             # NEW: Shift model
    fnb_order.py         # NEW: FnbOrder model
    pricing_override.py  # NEW: PricingOverride model
    session.py           # MODIFY: customer_id NOT NULL, payment_mode
  app/schemas/
    customer.py          # NEW: profile schemas, walk-in schema
    employee.py          # NEW: Employee schemas
    shift.py             # NEW: Shift schemas
    fnb_order.py         # NEW: FnbOrder schemas
    pricing_override.py  # NEW: PricingOverride schemas
    session.py           # MODIFY: customer_id required, payment_mode
  app/routers/
    employees.py         # NEW: Employee CRUD + login + clock-in/out
    shifts.py            # NEW: Shift endpoints
    fnb_orders.py        # NEW: F&B order endpoints
    pricing_overrides.py # NEW: Admin pricing override endpoints
    sessions.py          # MODIFY: mandatory customer, profile update on checkout
    customers.py         # MODIFY: relaxed phone, profile fields
  app/services/
    billing.py           # MODIFY: 1-hour minimum, pricing override support
frontend/src/
  styles/
    theme.ts             # NEW: Command Center dark theme constants
  components/
    SeatCard.tsx         # MODIFY: Dark theme, hover actions
    SeatGrid.tsx         # MODIFY: Dense layout
    CustomerSelectDialog.tsx # NEW: Search + walk-in creation
    WalkInForm.tsx       # NEW: Quick customer creation
    CustomerProfileCard.tsx # NEW: Display auto-built stats
    FnbOrderForm.tsx     # NEW: Simple order entry
    FnbOrderBadge.tsx    # NEW: Show order count on seat
    PricingOverridePanel.tsx # NEW: Admin override form
    ActiveSessionView.tsx # MODIFY: Integrated F&B + override
  pages/
    DashboardPage.tsx    # MODIFY: New layout, overview panel
    SeatDetailPage.tsx   # MODIFY: Dark theme, mandatory customer, F&B
    CustomersPage.tsx    # MODIFY: Search, profile view, walk-in
    EmployeePage.tsx     # NEW: Clock-in/out, shift history
    LoginPage.tsx        # MODIFY: Dark theme
    HistoryPage.tsx      # MODIFY: Dark theme
  context/
    AuthContext.tsx      # MODIFY: Support employee login
    DashboardModeContext.tsx # NEW: Customer/Employee mode toggle
```

---

### Task 1: Update Customer Model & Schema

**Files:**
- Create: `backend/app/models/customer.py` (REPLACE)
- Create: `backend/app/schemas/customer.py` (REPLACE)
- Test: `backend/app/tests/test_customers_v2.py`

**Interfaces:**
- Consumes: Existing `Customer` model in `conftest.py`
- Produces: Enhanced `Customer` with profile fields, `MembershipTier`, `is_walk_in`

**Backend Changes:**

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

**Schema Changes:**

```python
# backend/app/schemas/customer.py
from pydantic import税Model, ConfigDict
from typing import Optional

class CustomerCreate(BaseModel):
    name: str
    phone: Optional[str] = None
    email: Optional[str] = None
    dob: Optional[str] = None
    is_walk_in: bool = True

class CustomerProfileUpdate(BaseModel):
    """Editable fields that don't affect auto-calculated stats"""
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

- [ ] **Step 1:** Delete and rewrite `backend/app/models/customer.py` with the new model above
- [ ] **Step 2:** Delete and rewrite `backend/app/schemas/customer.py` with the schemas above
- [ ] **Step 3:** Update `conftest.py` to use new Customer schema (add `phone` when creating test customer)
- [ ] **Step 4:** Run backend tests: `cd backend && pytest app/tests/test_customers.py -v`
- [ ] **Step 5:** Commit: `git add backend/ && git commit -m "feat(v2): enhance Customer model with profile fields and membership tier"`

---

### Task 2: Create Employee Model with Independent PIN Auth

**Files:**
- Create: `backend/app/models/employee.py`
- Create: `backend/app/schemas/employee.py`
- Create: `backend/app/routers/employees.py`
- Modify: `backend/app/main.py` (register router)
- Test: `backend/app/tests/test_employees.py`

**Interfaces:**
- Consumes: `core/security.py` (`hash_pin`, `verify_pin`) and `create_access_token`
- Produces: `/api/employees/login` endpoint returning JWT with `role="employee"`

**Key Design Decision:** Employees use the same `hash_pin` / `verify_pin` utilities as Users. They have their own `/employees/login` endpoint that returns a standard JWT. The `get_current_user` dependency already checks the `role` field in the JWT payload, so `role="employee"` just works with existing auth flow.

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
    role: Mapped[str] = mapped_column(String(50), default="cashier")  # cashier, manager
    hourly_rate: Mapped[float] = mapped_column(Float, default=0.0)
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    pin_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
```

**Router:** Provide `POST /employees/login` that validates PIN against `pin_hash` and returns a JWT with `role="employee"` and `sub=<employee_id>`.

- [ ] **Step 1:** Create Employee model
- [ ] **Step 2:** Create Employee schemas (create, update, response)
- [ ] **Step 3:** Create Employee router with CRUD + login
- [ ] **Step 4:** Register router in `main.py`
- [ ] **Step 5:** Write tests verifying login with correct/incorrect PIN
- [ ] **Step 6:** Commit: `git add backend/ && git commit -m "feat(v2): add Employee model with independent PIN auth"`

---

### Task 3: Create Shift Model & Endpoints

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

**Routes:**
- `POST /api/employees/{id}/clock-in` — create new active shift
- `POST /api/employees/{id}/clock-out` — close shift, compute hours/pay
- `GET /api/employees/{id}/shifts` — list shifts for employee

- [ ] **Step 1:** Create Shift model
- [ ] **Step 2:** Create Shift schemas
- [ ] **Step 3:** Add clock-in/out endpoints to employees router
- [ ] **Step 4:** Write tests
- [ ] **Step 5:** Commit: `git add backend/ && git commit -m "feat(v2): add Shift model and clock-in/out endpoints"`

---

### Task 4: Enforce Mandatory Customer on Session Start + Payment Mode

**Files:**
- Modify: `backend/app/models/session.py`
- Modify: `backend/app/schemas/session.py`
- Modify: `backend/app/routers/sessions.py`
- Modify: `backend/app/tests/test_sessions.py`

**Interfaces:**
- Consumes: Customer model (Task 1), Session model
- Produces: `Session.customer_id` is now `nullable=False`, `Session.payment_mode` exists

```python
# backend/app/models/session.py additions
from sqlalchemy import String
# Add to Session class:
payment_mode: Mapped[str | None] = mapped_column(String(20), default="cash")
# Change customer_id to:
customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"), nullable=False)
```

```python
# backend/app/schemas/session.py additions
class SessionCreate(BaseModel):
    seat_id: int
    customer_id: int  # Changed from Optional to required
    payment_mode: str = "cash"

class SessionOut(BaseModel):
    # ... existing fields ...
    payment_mode: Optional[str] = None
```

```python
# backend/app/routers/sessions.py changes
@router.post("", response_model=SessionOut)
def start_session(payload: SessionCreate, ...):
    # Validate customer exists
    if not payload.customer_id:
        raise HTTPException(status_code=400, detail="customer_id is required")
    customer = db.query(Customer).filter(Customer.id == payload.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    # ... rest of session creation
```

- [ ] **Step 1:** Update Session model: `customer_id` NOT NULL, add `payment_mode`
- [ ] **Step 2:** Update Session schemas
- [ ] **Step 3:** Update `start_session` to require customer and validate it exists
- [ ] **Step 4:** Update existing tests to include `customer_id` in session creation
- [ ] **Step 5:** Commit: `git add backend/ && git commit -m "feat(v2): mandatory customer_id and payment_mode on sessions"`

---

### Task 5: Create F&B Order Model & Endpoints

**Files:**
- Create: `backend/app/models/fnb_order.py`
- Create: `backend/app/schemas/fnb_order.py`
- Create: `backend/app/routers/fnb_orders.py`
- Modify: `backend/app/main.py` (register router)
- Test: `backend/app/tests/test_fnb_orders.py`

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
    items: Mapped[str] = mapped_column(Text, nullable=False)  # JSON array
    total: Mapped[float] = mapped_column(Float, nullable=False)
    payment_mode: Mapped[str] = mapped_column(String(20), default="cash")
    status: Mapped[str] = mapped_column(String(20), default="pending")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )
```

**Routes:**
- `POST /api/fnb-orders` — create order
- `GET /api/fnb-orders/session/{session_id}` — get orders for a session
- `GET /api/fnb-orders/customer/{customer_id}` — get orders for a customer
- `PATCH /api/fnb-orders/{id}` — update order status

- [ ] **Step 1:** Create model
- [ ] **Step 2:** Create schemas
- [ ] **Step 3:** Create router
- [ ] **Step 4:** Register in main.py
- [ ] **Step 5:** Write tests
- [ ] **Step 6:** Commit: `git add backend/ && git commit -m "feat(v2): add F&B Order model and endpoints"`

---

### Task 6: Create PricingOverride Model & Endpoints

**Files:**
- Create: `backend/app/models/pricing_override.py`
- Create: `backend/app/schemas/pricing_override.py`
- Create: `backend/app/routers/pricing_overrides.py`
- Modify: `backend/app/main.py` (register router)
- Test: `backend/app/tests/test_pricing_overrides.py`

```python
# backend/app/models/pricing_override.py
from datetime import datetime, timezone
from sqlalchemy import Integer, String, DateTime, Float, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base

class PricingOverride(Base):
    __tablename__ = "pricing_overrides"

    id: Mapped[int] = mapped_column(primary
    This table allows an admin to temporarily change the pricing for a specific seat_id (or all seats if seat_id is None)."
    Key" value_id: Mapped[int] = mapped_column(Integer, primary_key=True)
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

**Routes:**
- `POST /api/pricing-overrides` — create override (admin only)
- `GET /api/pricing-overrides` — list active overrides
- `DELETE /api/pricing-overrides/{id}` — remove override (admin only)

**Helper function to use in billing:**
```python
def get_effective_rate(session: SessionModel, db: Session) -> int:
    """Return the rate per minute to use, considering active pricing overrides."""
    now = datetime.now(timezone.utc)
    # Check for seat-specific override first
    override = db.query(PricingOverride).filter(
        PricingOverride.seat_id == session.seat_id,
        PricingOverride.start_time <= now,
        (PricingOverride.end_time is None or PricingOverride.end_time > now)
    ).first()
    if override:
        return override.new_rate_per_minute
    # Check for global override (seat_id IS NULL)
    override = db.query(PricingOverride).filter(
        PricingOverride.seat_id == None,
        PricingOverride.start_time <= now,
        (PricingOverride.end_time is None or PricingOverride.end_time > now)
    ).first()
    if override:
        return override.new_rate_per_minute
    # Fallback to default from settings
    settings = db.query(Settings).first()
    return settings.rate_per_minute if settings else 500
```

- [ ] **Step 1:** Create model
- [ ] **Step 2:** Create schemas
- [ ] **Step 3:** Create router with admin-only protection via `require_role(UserRole.admin)`
- [ ] **Step 4:** Register in main.py
- [ ] **Step 5:** Write tests
- [ ] **Step 6:** Commit: `git add backend/ && git commit -m "feat(v2): add PricingOverride model and admin endpoints"`

---

### Task 7: Enhanced Billing Service (1-Hour Minimum + Pricing Override)

**Files:**
- Modify: `backend/app/services/billing.py`
- Modify: `backend/app/tests/test_billing.py`
- Modify: `backend/app/routers/sessions.py` (call updated billing function)

**Key Requirement:** 1-hour minimum charge, then per-minute billing. Round UP to next whole minute.

```python
# backend/app/services/billing.py
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from sqlalchemy.orm import Session

def calculate_cost(duration_seconds: int, rate_per_minute: int,
                     db: "Session" = None, seat_id: int = None) -> int:
    """Return cost in cents. Applies 1-hour minimum, then per-minute with ceiling rounding."""
    if duration_seconds <= 0:
        return 0
    minutes = (duration_seconds + 59) // 60  # ceiling division
    # Apply 1-hour minimum
    effective_minutes = max(minutes, 60)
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

- [ ] **Step 1:** Update `calculate_cost` to enforce 1-hour minimum (60 minutes)
- [ ] **Step 2:** Add `calculate_membership_tier` function
- [ ] **Step 3:** Update tests to verify 1-hour minimum (e.g., 5-minute session = 60 min billing)
- [ ] **Step 4:** Update `sessions.py` checkout to pass `rate` computed from `get_effective_rate()`
- [ ] **Step 5:** Commit: `git add backend/ && git commit -m "feat(v2): enforce 1-hour minimum billing and add membership tier calculation"`

---

### Task 8: Updated Checkout Flow (Auto-Build Customer Profile + Membership Tier)

**Files:**
- Modify: `backend/app/routers/sessions.py` (checkout endpoint)
- Modify: `backend/app/routers/customers.py` (return profile fields)

**Interfaces:**
- Consumes: Customer model (Task 1), billing service (Task 7), F&B orders (Task 5)
- Produces: Auto-updated customer profile, membership tier recalculation

```python
# In backend/app/routers/sessions.py — checkout endpoint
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

    # Rolling average session length
    if customer.total_visits > 1:
        customer.average_session_length = (
            (customer.average_session_length * (customer.total_visits - 1)) + duration_min
        ) / customer.total_visits
    else:
        customer.average_session_length = duration_min

    # Membership tier
    customer.membership_tier = calculate_membership_tier(
        customer.total_spend, customer.total_vis浃is
    )

    db.commit()
```

**In the checkout endpoint, after computing cost:**
```python
# Update customer profile if session has a customer
if session.customer_id:
    update_customer_profile(db, session)
    # Also increment total_orders if F&B orders existed
    order_count = db.query(FnbOrder).filter(
        FnbOrder.session_id == session.id
    ).count()
    if order_count > 0:
        customer = db.query(Customer).filter(Customer.id == session.customer_id).first()
        if customer:
            customer.total_orders += order_count
            db.commit()
```

- [ ] **Step 1:** Add `update_customer_profile` helper in `sessions.py`
- [ ] **Step 2:** Call it from checkout endpoint
- [ ] **Step 3:** Add F&B order count to customer profile update
- [ ] **Step 4:** Write test verifying profile auto-updates on checkout
- [ ] **Step 5:** Commit: `git add backend/ && git commit -m "feat(v2): auto-build customer profile and membership tier on checkout"`
