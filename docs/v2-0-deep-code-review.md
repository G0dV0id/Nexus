# Nexus v2.0 Deep Code Review

> **Date:** 2026-07-03
> **Scope:** Comprehensive review of the v2.0 plan against the actual codebase
> **Goal:** Identify integration issues, test breakages, data migration concerns, and missing edge cases before implementation begins.

---

## 1. Critical Findings Summary

| Severity | Count | Category |
|----------|-------|----------|
| **Blocker** | 4 | Will break tests / existing functionality |
| **High** | 6 | Significant risk during implementation |
| **Medium** | 5 | Should address during implementation |
| **Low** | 3 | Nice-to-have improvements |

---

## 2. Blocker Issues (Will Break Things)

### 2.1 `customer_id` NOT NULL — Breaks Existing Tests & Production Data

**Problem:** The plan makes `Session.customer_id` NOT NULL. Two major problems:

1. **Existing tests create sessions without `customer_id`**:
   - `test_sessions.py:20` — `client.post("/api/sessions", json={"seat_id": 1})` — no customer_id
   - `test_sessions.py:34` — same issue (start session without customer)
   - `test_sessions.py:92` — same issue (pause/resume test)

2. **Existing production data**: Any existing sessions in a production DB will have NULL `customer_id`.

**Fix in plan:**
- Add a **migration step** that assigns existing NULL customer_ids to a default "Walk-in" customer before making the column NOT NULL.
- Update all tests to include `customer_id` when creating sessions.
- Consider a two-step migration: (1) add default walk-in customer, (2) update NULL rows, (3) alter column.

### 2.2 Alembic Migration — Missing for ALL v2.0 Model Changes

**Problem:** The plan mentions migrations but doesn't specify which migration file to create or the order.

Current state:
- `backend/alembic/versions/001_initial_schema.py` — creates the v1.0 schema.
- No subsequent migrations exist.

For each v2.0 backend task, a migration is needed:
- Customer model: add columns (`email`, `dob`, `total_playtime_hrs`, etc.)
- Employee model: new table
- Shift model: new table
- FnbOrder model: new table
- PricingOverride model: new table
- Session model: add `payment_mode`, alter `customer_id` to NOT NULL

**Fix in plan:** Add a single comprehensive migration that handles all v2.0 schema changes atomically, or individual migrations per task (better for rollback). Recommend individual per task.

### 2.3 `create_access_token` Signature Mismatch for Employee Auth

**Problem:** `core/security.py` defines:
```python
def create_access_token(*, user_id: int, role: str) -> str
```

For Employee auth, we want to return JWTs with `sub=<employee_id>` and `role="employee"`. The `user_id` parameter name is a bit misleading but functionally works — `sub` is just a string. However, the **naming is confusing** when calling from the Employee router.

**Risk:** Someone reading the code later might assume `user_id` means it only works for User model, not Employee model.

**Fix in plan:** Either rename `user_id` to `subject_id` or simply document that `user_id` is a generic subject ID. No code change needed, just documentation.

### 2.4 `get_current_user` Role Check — Employee Token Compatibility

**Problem:** `core/dependencies.py`:
```python
def require_role(role: UserRole):
    def checker(current_user: dict = Depends(get_current_user)) -> dict:
        if current_user.get("role") not in (role.value, "admin"):
            raise HTTPException(status_code=403, detail="Insufficient privileges")
        return current_user
```

For Employee routes, we'd want `require_role("employee")` — but `UserRole` enum only has `admin` and `cashier`. Using string works but is inconsistent.

**Fix in plan:** Either extend `UserRole` enum to include `employee`, or change `require_role` to accept a string. Recommend extending the enum:
```python
class UserRole(str, enum.Enum):
    admin = "admin"
    cashier = "cashier"
    employee = "employee"  # NEW
```

---

## 3. High-Risk Issues

### 3.1 Frontend `SeatCard.tsx` — Click Behavior Conflict

Current `SeatCard.tsx` has `onClick={() => nav(\`/seats/${seat.id}\`)}` for ALL seats. For v2, when clicking a **free** seat, the flow should:
1. Show `CustomerSelectDialog`
2. After customer selection, create the session
3. THEN navigate to seat detail

The current SeatCard doesn't distinguish between "click to view" (occupied/paused) and "click to start" (free). This needs UX thought.

**Fix:** Update SeatCard to accept an `onSelect` prop for free seats, or handle the flow in SeatDetailPage (navigate first, then start session from seat detail).

### 3.2 `useDashboardSocket.ts` — Missing Message Types for v2.0

Current WebSocket handler (`frontend/src/ws/useDashboardSocket.ts`) handles:
- `tick` → update timers
- `seat_update` → invalidate seat queries
- `command_ack` → set command result

For v2.0, new message types may be needed:
- `fnb_order_created` — update F&B badge counts
- `employee_clocked_in` — update shift status
- `pricing_override_applied` — refresh rates

**Fix:** Document these as needed, or handle reactively via query invalidation (which already works for seat updates).

### 3.3 Billing `calculate_cost` — 1-Hour Minimum Edge Cases

Current `calculate_cost(59, 100)`, which already rounds up to 1 minute. For v2, the 1-hour minimum means:
- `calculate_cost(0, 100)` → `0` (immediate checkout, no cost)
- `calculate_cost(300, 100)` → `60 * 100 = 6000` (5 min → 60 min billing)
- `calculate_cost(3600, 100)` → `60 * 100 = 6000` (exactly 1 hour)

But we need to check: is the 1-hour minimum charge the base rate, or does it apply per-minute after that? The spec says "1 hour minimum charge, then per-minute billing" — this could mean:

**Option A (simpler):** First hour is a flat fee, then per-minute.
**Option B (current plan):** Round up to 60-minute minimum, then per-minute (what the plan implements).

The plan uses Option B (max(minutes, 60) * rate). This is simple and clear. **Verify this is what the user wants.**

### 3.4 `CheckoutModal.tsx` — Cost Display in Dollars

Current display: `const costDollars = (cost / 100).toFixed(2)`

This works for cents → dollars. No change needed for v2.0.

### 3.5 Seed Script Needs Update for v2.0

`backend/scripts/seed.py` currently seeds: admin user, settings, seats. For v2, it should also seed:
- Default employee(s) for testing
- Ensure the `total_hours` column still works (it will be renamed per the plan)

**Risk:** After renaming `total_hours` to `total_playtime_hrs`, the seed script and any existing references will break.

### 3.6 Customer Model — `total_hours` vs `total_playtime_hrs` Rename

The existing Customer model has `total_hours: int` (total playtime in seconds). The plan renames this to `total_playtime_hrs: float` (changed from int to float, meaning in hours).

**Migration risk:** Existing data has total_hours in seconds. After migration, existing rows will show incorrect values (seconds interpreted as hours).

**Fix:** In the migration滚动 migration, convert seconds → hours: `UPDATE customers SET total_playtime_hrs = total_hours / 3600.0`

---

## 4. Medium-Risk Issues

### 4.1 PricingOverride — Row-Level Locking Not Considered

The `PricingOverride` table allows concurrent creation/deletion of overrides. Two admins could create overlapping overrides for the same seat. No locking mechanism is specified.

**Recommendation:** This is acceptable for v2.0. Add a note that race conditions on override creation are not a priority. The effective rate query uses `first()` which is deterministic enough.

### 4.2 F&B Order `items` as JSON String — Type Safety

Using `str` to store JSON array of items is functional but loses SQL-level queryability (e.g., "find all orders containing 'Coke'"). For v2.0, this is acceptable but should be noted as a limitation.

### 4.3 Frontend TypeScript Interfaces — Need New Types

Current types:
```typescript
// types/seat.ts
export interface Seat { id: number; name: string; status: "free" | "occupied" | "paused"; }

// types/session.ts  
export interface Session { /* ... */ }

// types/customer.ts
export interface Customer { /* ... */ }
```

v2.0 needs:
- `types/employee.ts`
- `types/fnbOrder.ts`
- `types/pricingOverride.ts`
- Update `types/session.ts` to include `payment_mode` and `customer_id` (now required)

### 4.4 `conftest.py` — Test Fixture for Employee PIN Auth

The `seed_client` fixture seeds `User` but not `Employee`. Any test that requires employee auth will need a separate fixture or the fixture needs updating.

**Fix:** Add `Employee` seed to `seed_client` or create a new fixture.

### 4.5 WebSocket Ticker — Broadcasting Timer Events

The ticker (`app/ws/ticker.py`) broadcasts `tick` messages for active sessions. This doesn't need changes for v2.0, but verify after all model changes.

---

## 5. Low-Risk / Nice-to-Have

### 5.1 `last_visit` as String vs DateTime

The plan stores `last_visit` as `str` with `isoformat()`. This is fine but loses DB-level date comparison. For v2.0, acceptable.

### 5.2 `MembershipTier` Enum — Where to Define?

The plan defines `MembershipTier` in `models/customer.py`. Good — keep it there. But consider if it needs to be in `schemas/customer.py` for Pydantic validation. Currently `membership_tier` is just a `str` in the model, not an enum.

### 5.3 `WalkInForm.tsx` — Phone Validation

Spec says "Phone numbers must accept < 10 digits". The form currently just has an `<input>` with no validation. Should add `maxLength={9}` or a note that the backend also doesn't enforce a minimum.

---

## 6. Complete Test Impact Analysis

### Tests That Will BREAK When `customer_id` Becomes NOT NULL:

| File | Line | Test Name | Fix |
|------|------|-----------|-----|
| `test_sessions.py` | 20 | `test_start_session_marks_seat_occupied` | Add `customer_id` to POST body |
| `test_sessions.py` | 34 | `test_full_lifecycle` | Add `customer_id` to POST body |
| `test_sessions.py` | 73 | `test_customer_total_hours_incremented_on_checkout` | Already has `customer_id`, OK |
| `test_sessions.py` | 92 | `test_pause_and_resume_updates_elapsed` | Add `customer_id` to POST body |
| `test_ws.py` | 72 | `test_broadcast_reaches_connected_client` | POST to `/api/sessions` — needs `customer_id` |
| `test_ws.py` | 81 | `test_client_receives_data` | OK (no POST) |

### Tests That Will BREAK When Customer Model Changes:

| File | Change | Impact |
|------|--------|--------|
| `test_sessions.py` | `total_hours` → `total_playtime_hrs` | Line 84: `customer.total_hours` → `customer.total_playtime_hrs` |
| `conftest.py` | Customer has new required fields | No impact (new fields have defaults) |
| `test_auth.py` | None | No impact |
| `test_agent_auth.py` | None | No impact |

---

## 7. Migration Order Recommendation

Since each v2.0 backend task depends on the models, and DB migrations are the foundation:

**Recommended Migration Order:**
1. **Migration 002:** Add Customer profile fields (Task 1)
2. **Migration 003:** Create Employee table (Task 2)
3. **Migration 004:** Create Shift table (Task 3)
4. **Migration 005:** Create FnbOrder table (Task 5)
5. **Migration 006:** Create PricingOverride table (Task 6)
6. **Migration 007:** Add `payment_mode` to Session + make `customer_id` NOT NULL (Task 4)

Or create a single consolidated migration for simplicity.

---

## 8. Frontend Integration Checklist

| Component | v2.0 Change | Integration Point | Risk |
|-----------|-------------|---------------------|------|
| `App.tsx` | Add routes for EmployeePage, etc. | `react-router-dom` | Low |
| `AuthContext.tsx` | Support employee login | Store `role="employee"` | Medium |
| `DashboardPage.tsx` | New layout, stats | Stats from API | Low |
| `SeatCard.tsx` | Dark theme | Already using colors | Low |
| `SeatDetailPage.tsx` | Mandatory customer, F&B | Forms + API calls | High |
| `CustomersPage.tsx` | Profile view, walk-in | New components | Medium |
| `LoginPage.tsx` | Dark theme + employee login | Form + auth state | Medium |
| API Client | No changes needed | Already generic | Low |

---

## 9. Remaining Unanswered Questions

1. **Can an Employee also be a User?** The plan says "separate PIN auth" for Employees. But can the same person have both a User account (for admin/cashier tasks) AND an Employee record (for shift tracking)? If yes, how does the login form distinguish?

2. **Walk-in customer — one-click or form?** The current plan shows a `WalkInForm` with Name, Phone, Payment Mode. Is this a modal or inline? How does it flow from clicking a free seat?

3. **F&B orders — when are they paid?** Are F&B orders paid at the time of creation, or added to the session total at checkout? If the latter, the session `cost` needs to include F&B.

4. **Pricing overrides — multiple active?** If a seat has a seat-specific AND a global override both active, which one wins? Current plan checks seat-specific first.

---

## 10. Recommended Fixes to Add to the Plan

Based on this review, the plan should be updated to include:

1. **Migration strategy** — specific migration files and order
2. **Test updates** — all tests that need `customer_id` added
3. **Data migration** — handle existing NULL customer_ids, `total_hours` → `total_playtime_hrs`
4. **UserRole enum extension** — add `employee`
5. **SeatCard click flow** — clarify UX for free vs occupied seats
6. **Frontend type definitions** — add Employee, FnbOrder, PricingOverride interfaces
7. **Seed script update** — seed employees
8. **F&B order payment** — clarify when F&B is paid (creation vs checkout)
9. **`create_access_token` documentation** — clarify it works for both User and Employee
10. **WebSocket message types** — document if any new WS types needed

---

*Deep Code Review completed: 2026-07-03*
