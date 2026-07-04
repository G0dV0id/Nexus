# Nexus v2.0 — Design Specification

> Date: 2026-07-01
> Target: 25+ seat esports arena
> Status: Approved for implementation

---

## 1. Executive Summary

Nexus v2.0 transforms the basic seat timer into a **complete venue management platform**. The core change: a customer must be identified before any seat can be occupied, enabling automatic profile building, purchase tracking, and business intelligence. The system supports seat sessions, food & beverage orders, walk-in customer capture, employee clock-in/out, and admin pricing overrides — all behind a modern, information-dense dashboard.

---

## 2. Data Model

### 2.1 Customer

```sql
CREATE TABLE customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    -- BASIC (required for walk-in entry)
    name TEXT NOT NULL,
    phone TEXT NOT NULL,           -- duplicates allowed (same name, different people)

    -- CONTACT (optional, can add later)
    email TEXT,
    dob TEXT,                       -- ISO date YYYY-MM-DD

    -- PROFILE (auto-built, read-only in UI, soft-lock with warning on edit)
    total_playtime_hrs REAL DEFAULT 0,       -- derived from completed sessions
    total_spend REAL DEFAULT 0,              -- $ from sessions + F&B
    total_visits INTEGER DEFAULT 0,          -- auto-incremented per completed session
    total_orders INTEGER DEFAULT 0,          -- F&B order count
    last_visit TEXT,                        -- ISO datetime of most recent checkout
    average_session_length REAL DEFAULT 0,  -- rolling average in minutes

    -- STATUS
    membership_tier TEXT DEFAULT 'bronze',  -- bronze, silver, gold, platinum, vip
    custom_tags TEXT,                       -- JSON array of strings
    notes TEXT,
    banned INTEGER DEFAULT 0,               -- 0 or 1
    ban_reason TEXT,

    -- META
    is_walk_in INTEGER DEFAULT 1,           -- 1=true auto-set on quick-create
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
```

### 2.2 Employee

```sql
CREATE TABLE employees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'cashier',   -- admin, cashier, manager, owner
    hourly_rate REAL NOT NULL DEFAULT 0,    -- $ per hour
    phone TEXT,
    active INTEGER DEFAULT 1,               -- 0 or 1
    pin_hash TEXT NOT NULL,                 -- bcrypt hashed PIN for clock-in/out
    created_at TEXT NOT NULL
);
```

### 2.3 Shift (Simple)

```sql
CREATE TABLE shifts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    clock_in TEXT NOT NULL,                 -- ISO datetime
    clock_out TEXT,                         -- ISO datetime or NULL if active
    hours_worked REAL,                      -- auto-calculated on clock_out
    pay REAL,                               -- hours_worked × hourly_rate
    created_at TEXT NOT NULL,
    FOREIGN KEY (employee_id) REFERENCES employees(id)
);
```

### 2.4 F&B Order

```sql
CREATE TABLE fnb_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    session_id INTEGER,                     -- nullable (walk-in orders)
    seat_id INTEGER,                        -- nullable
    items TEXT NOT NULL,                    -- JSON array of {name, qty, price}
    total REAL NOT NULL,
    payment_mode TEXT DEFAULT 'cash',       -- cash, transfer, card, qr code
    status TEXT DEFAULT 'pending',            -- pending, served, paid, cancelled
    created_at TEXT NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id)
);
```

### 2.5 Pricing Override (Per Session)

```sql
CREATE TABLE pricing_overrides (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL UNIQUE,      -- one override per session
    original_rate_per_minute INTEGER,          -- in cents, the DB default
    override_rate_per_minute INTEGER,          -- in cents, the override value
    mode TEXT DEFAULT 'per_minute',            -- or 'standard' to revert
    reason TEXT,
    admin_id INTEGER,                          -- who applied it
    created_at TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id)
);
```

---

## 3. Seat Occupation Flow

### 3.1 Mandatory Customer Selection

**Before:** Click seat → Timer starts (no customer)

**After:** Click seat → Customer Selection Dialog → Timer starts

The dialog has two modes:

**Mode A: Search Existing**
```
┌─────────────────────────────────────────┐
│  Customer for Seat {n}                  │
│  [______________________________] [🔍]  │
│                                         │
│  Results:                               │
│  ┌──────────────┐                       │
│  │ John Doe      │ Bronze  ☎ 555-0101   │
│  │ Sarah Smith   │ Gold    ☎ 555-0202   │
│  └──────────────┘                       │
│                                         │
│  OR                                       │
│  [+ New Walk-in]                        │
│                                         │
│                    [Cancel]  [Start]    │
└─────────────────────────────────────────┘
```

**Mode B: New Walk-in**
```
┌─────────────────────────────────────────┐
│  New Customer — Seat {n}                 │
│                                         │
│  Name         [________________] *    │
│  Phone        [________________] *      │
│  Payment Mode  [Cash ○] [Transfer ○]   │
│                [Card   ○] [QR Code ○]  │
│                                         │
│  ─ Optional ─                            │
│  Email        [________________]        │
│  DOB          [____-__-__]              │
│                                         │
│  [Cancel]            [Start Session]    │
└─────────────────────────────────────────┘
```

Rules:
- `*` = required
- Phone with `< 10` digits is acceptable (handled in frontend validation only — DB stores as-is)
- On submit, a `Customer` is auto-created with `is_walk_in: 1`
- The active session is linked to this `customer_id`
- Payment mode is stored on the session for checkout calculations

### 3.2 Walk-in Upgrade Path

Any walk-in customer can be "upgraded" later by filling in optional fields. The dashboard shows a subtle indicator on walk-ins (e.g., a small "⚡" icon) suggesting staff to complete the profile.

---

## 4. Billing & Pricing Engine

### 4.1 Default Pricing Model

```
Standard (customer-visible):
  MINIMUM: 1 hour = rate_per_minute × 60
  AFTER 1h: per-minute billing at rate_per_minute
  ROUNDING: round UP to next whole minute
```

Example (rate = $5/min = $300/hr):
```
Playtime        | Calculation              | Cost
----------------|--------------------------|--------
30 minutes      | $300 (min applies)       | $300
1h 15m          | $300 + (15 × $5)         | $375
1h 1m           | $300 + (1 × $5)          | $305
5 seconds       | $300 (min applies)       | $300
```

### 4.2 Admin Override

A hidden-by-default "Pricing Override" button appears on the active session detail page. Only admin/manager can see it.

```
Admin Pricing Override
──────────────────────
Current: $300/hr (minimum 1h)

[●] Standard (default)
[○] Per-Minute Mode
    Rate: $[___].__/min

Reason (for logs):
[________________________]

          [Cancel] [Apply]
```

Rules:
- Override is **per-session**
- Reason is **mandatory** for audit trail
- Override rate must be > 0
- On checkout, receipt shows standard or override mode (admin discretion)
- All overrides are logged to a new `pricing_overrides` table

---

## 5. Customer Profile — Auto-Building

When a session is **checked out**, the system automatically updates the customer's profile:

```python
def update_customer_profile(session, customer):
    duration_min = session.duration_seconds / 60
    cost_dollars = session.cost / 100  # cents to dollars

    customer.total_playtime_hrs += duration_min / 60
    customer.total_spend += cost_dollars
    customer.total_visits += 1
    customer.last_visit = session.end_time.isoformat()

    # Rolling average
    customer.average_session_length = (
        (customer.average_session_length * (customer.total_visits - 1)) + duration_min
    ) / customer.total_visits

    # Membership tier auto-assignment
    customer.membership_tier = calculate_tier(customer)
```

### Membership Tier Algorithm:
```python
def calculate_tier(customer):
    if customer.total_spend >= 5000 or customer.total_visits >= 100:
        return "vip"
    elif customer.total_spend >= 2000 or customer.total_visits >= 50:
        return "platinum"
    elif customer.total_spend >= 500 or customer.total_visits >= 20:
        return "gold"
    elif customer.total_spend >= 100 or customer.total_visits >= 5:
        return "silver"
    return "bronze"
```

### Profile Fields — Immutability Rules:

| Field | Editable? | Notes |
|-------|-----------|-------|
| name | ✅ Yes | Basic info |
| phone | ✅ Yes | Basic info |
| email | ✅ Yes | Basic info |
| dob | ✅ Yes | Basic info |
| total_playtime_hrs | ⚠️ Soft-locked | Warning on edit: "This affects all session reports" |
| total_spend | ⚠️ Soft-locked | Warning on edit |
| total_visits | ⚠️ Soft-locked | Warning on edit |
| average_session_length | ⚠️ Soft-locked | Warning on edit |
| last_visit | 🚫 No | Always derived from session end_time |
| membership_tier | ✅ Yes (manual) | But auto-overwritten by tier calc on each checkout |
| custom_tags | ✅ Yes | Free text tags |
| notes | ✅ Yes | Free text |
| banned | ✅ Yes (admin only) | Toggle with reason field |

---

## 6. Food & Beverage

### Simple Order Flow

1. On seat detail page, "+ F&B Order" button
2. Opens order form:
```
┌─────────────────────────────────────┐
│  Add Order — Seat {n                │
├─────────────────────────────────────┤
│  Item      Qty   Price              │
│  ┌────────┐  [1]  $[__]  [×]       │
│  ┌────────┐  [1]  $[__]  [×]       │
│  [+ Add Item]                       │
├─────────────────────────────────────┤
│  Subtotal: $0.00                    │
│  Payment: [Cash] [Card] [Transfer] [QR]│
│                                     │
│  [Cancel]          [Place Order]   │
└─────────────────────────────────────┘
```

- Items are free-form (name + price), not pre-cataloged
- Orders are linked to both customer and session
- Once placed, order appears on seat detail card as a badge/count
- Status: pending → served → paid → (cancelled)

### Integration with Session

When a session is checked out, any F&B orders linked to that session are automatically added to the total:
```
Session Costexcluding: $300.00
F&B orders:        + $45.00
─────────────────────────
TOTAL:              $345.00
```

---

## 7. Employee Time Tracking (Minimal)

### Dashboard Toggle

Header bar has a switch: **[Customer Mode]  [Employee Mode]**

### Employee Mode View

```
┌─────────────────────────────────────────────────────────┐
│  🎮 NEXUS              [Customer Mode]  [👤 Admin]        │
├─────────────────────────────────────────────────────────┤
│  EMPLOYEE MODE                                          │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  [Clock In]  [Clock Out]                                │
│                                                         │
│  Name           Role        Status     Today    Total    │
│  ─────────────────────────────────────────────────────  │
│  John Doe       Cashier     ● On        4.5h    32h      │
│  Sarah Smith    Cashier     ○ Off       0h      28h      │
│  Mike Johnson   Manager     ● On        2h      15h      │
│                                                         │
│  ─ Active Shift ─                                        │
│  Mike Johnson    Started: 09:00 AM   Hours: 2.0          │
│                                                         │
│  [Stop Clock-out]                                       │
└─────────────────────────────────────────────────────────┘
```

### Rules:
- Simple clock in / clock out per employee
- Auto-calculate `hours_worked = clock_out - clock_in`
- Auto-calculate `pay = hours_worked × hourly_rate`
- One active shift per employee at a time
- Manager/admin can view any employee's shift history

---

## 8. UI/UX Design Direction — "Command Center"

### Aesthetic: Dark + Premium + Data-Dense

**Mood:** "A professional esports arena command center — where every pixel serves information."

Inspiration:
- **OBS Studio** — dark, utilitarian, no decoration
- **Apple Store** — generous spacing, premium feel
- **Visual Studio Code** — information hierarchy, keyboard-friendly
- **Stock trading terminals** — real-time data, dense but readable

### Color Palette (Dark Theme)

```css
--bg-primary:      #0a0a0f       /* Deep charcoal */
--bg-secondary:    #12121a       /* Lighter panel bg */
--bg-tertiary:     #1a1a28       /* Card/interactive bg */
--accent:          #00d4aa       /* Cyan/green — brand color */
--accent-secondary:#ff6b35       /* Orange — alerts/warning */
--text-primary:    #e8e8ec       /* White-ish */
--text-secondary:  #8b8b9e       /* Muted text */
--border:          #2a2a3a       /* Subtle borders */

/* Status colors */
--status-free:     #10b981       /* Emerald green */
--status-occupied: #ef4444       /* Red */
--status-paused:   #f59e0b       /* Amber yellow */
```

### Typography

- **Primary:** `Inter` or `Outfit` — clean, modern sans-serif
- **Monospace:** `JetBrains Mono` or `Fira Code` — for timers, prices, rates
- **Status:** Bold, large, always mono-spaced numbers

### Dashboard Layout (Customer Mode)

```
┌──────────────────────────────────────────────────────────────┐
│  🎮 NEXUS          [●] Customer Mode   [👤 Admin]  [Logout]  │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐  ┌────────────────────────────────────┐     │
│  │ OVERVIEW     │  │ SEAT GRID (responsive, no scroll)  │     │
│  │ Today        │  │                                    │     │
│  │ $1,234.00   │  │  [G1][G2][G3][G4][G5][G6][G7][G8] │     │
│  │ 32 sessions │  │  [G9][G10]...[G24][G25]           │     │
│  │ 12 active   │  │                                    │     │
│  │             │  │  Key: 🟢 Free  🔴 Occupied  🟡 Paused│     │
│  │ Quick Filters│  └────────────────────────────────────┘     │
│  │ [All] [Free] │                                             │
│  │ [Occupied]   │  Recent Sessions                            │
│  │ [Paused]     │  ┌──────────────────────────────────┐    │
│  │              │  │ Seat 17  | John D. | 1h 23m | $375│    │
│  │              │  │ Seat 3   | Sarah S. | 45m    | $300│    │
│  │              │  └──────────────────────────────────┘    │
│  └──────────────┘                                             │
│                                                               │
├──────────────────────────────────────────────────────────────┤
│  [Customers] [History] [Reports] [Settings]                  │
└──────────────────────────────────────────────────────────────┘
```

### Seat Card Design (Hover)

```
┌──────────────────┐
│  Seat 17         │
│  ┌────────────┐  │
│  │   🔴       │  │
│  │  OCCUPIED  │  │
│  │  1h 23m    │  │
│  └────────────┘  │
│  John D. ⭐ Gold │
│  [Pause] [End]   │
└──────────────────┘
```

### Key Principles

1. **1-screen dashboard** — all 25 seats visible on 1080p without scrolling
2. **Monospace for numbers** — timers, prices, rates (perfect alignment)
3. **Status is BIG** — color fills the whole card, not just a small dot
4. **Contextual actions** — hover on seat reveals action buttons (Pause, End, Add F&B)
5. **Animations are functional** — number counters, timer ticks, not decoration
6. **Dark mode only** — reduces eye strain for staff working long shifts

---

## 9. API Changes

### New Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/admin/pricing-overrides` | admin | List all overrides |
| POST | `/api/admin/pricing-overrides` | admin | Apply an override |
| GET | `/api/admin/pricing-overrides/{session_id}` | admin | Get override for a session |
| GET | `/api/employees` | admin | List all employees |
| POST | `/api/employees` | admin | Create employee |
| POST | `/api/employees/{id}/clock-in` | self | Clock in |
| POST | `/api/employees/{id}/clock-out` | self | Clock out |
| GET | `/api/employees/{id}/shifts` | admin | Get shift history |
| POST | `/api/fnb-orders` | any | Place an F&B order |
| GET | `/api/fnb-orders/{session_id}` | any | Get orders for a session |
| PATCH | `/api/fnb-orders/{id}/status` | any | Update order status |

### Modified Endpoints

| Method | Path | Change |
|--------|------|--------|
| POST | `/api/sessions` | Now **requires** `customer_id` in body |
| POST | `/api/sessions/{id}/checkout` | Now includes F&B order totals, updates customer profile |
| GET | `/api/customers/{id}` | Now includes derived stats (total_spend, visits, etc.) |
| POST | `/api/customers` | Phone validation relaxed to `>= 1` char |

---

## 10. Error Handling

### Seat Occupation Without Customer
- **Error:** `400 Bad Request`
- **Message:** `"customer_id is required. Please select or create a customer."`
- **Frontend:** Redirect to customer selection modal

### Duplicate Phone on Walk-in
- **Behavior:** Show search results for existing customers with that phone. Ask: "Found existing customer 'John Doe' with this phone. Use existing or create new walk-in?"
- **No blocking** — a casual cashier won't know if a phone is a duplicate.

### Price Override Without Admin Role
- **Error:** `403 Forbidden`
- **Frontend:** Hide override button for non-admin users

---

## 11. Testing Strategy

| Layer | What | How |
|-------|------|-----|
| Unit | Billing with overrides, tier calculation | pytest |
| Unit | Clock-in/out, hours calc | pytest |
| Integration | Full session with F&B order | pytest + async client |
| E2E | Walk-in flow, seat occupation, checkout | Playwright |
| E2E | Employee clock-in/out | Playwright |
| E2E | Admin override flow | Playwright |
| Manual | 25+ seat grid on 1080p | Browser |
| Unit | Seat card hover, timer display | Vitest |

---

## 12. Database Migration

From v1 to v2, the following schema changes are needed:

1. Add `customers.phone` uniqueness dropped (allow duplicates)
2. Add `customers.is_walk_in` (default 1)
3. Add `customers.email`, `customers.dob`
4. Add all customer profile fields (10 new columns)
5. Create `employees` table
6. Create `shifts` table
7. Create `fnb_orders` table
8. Create `pricing_overrides` table
9. Modify `sessions` table: `customer_id` is now `NOT NULL`
10. Modify `sessions` table: add `payment_mode`

---

## 13. Phased Implementation

| Phase | Deliverable | Priority |
|-------|-------------|----------|
| 1 | Customer mandatory flow + walk-in dialog | Critical |
| 2 | Auto-building profiles + membership tiers | Critical |
| 3 | New dashboard UI ("Command Center") | Critical |
| 4 | Admin pricing override | High |
| 5 | F&B orders | High |
| 6 | Employee clock-in/out + mode toggle | Medium |
| 7 | Dark theme + seat card design refinements | Medium |
| 8 | Playwright E2E for all new flows | High |

---

*End of document*
