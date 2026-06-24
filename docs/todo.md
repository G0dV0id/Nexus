# Nexus — Implementation Roadmap (TODO.md)

---

## Progress Overview

| Phase | Title | Status |
| ----- | ----- | ------ |
| 0     | Project Setup | ⬜ Not Started |
| 1     | Foundation | ⬜ Not Started |
| 2     | Core Features | ⬜ Not Started |
| 3     | Integrations | ⬜ Not Started |
| 4     | Testing | ⬜ Not Started |
| 5     | Deployment | ⬜ Not Started |

---

## Phase 0 — Project Setup

> Goal: Initialize the repository, set up all three project components (backend, frontend, agent), and configure the database with WAL mode.
> **Complete this phase before Phase 1.**

### 0.1 Initialize Git Repository and Project Skeleton

- [ ] Create `backend/`, `frontend/`, `agent/` top-level folders
- [ ] Add `.gitignore` (Python venv, `node_modules`, `*.db`, `.env`, `dist/`, `build/`)
- [ ] Add root `README.md` and `LICENSE` (MIT)
- [ ] Commit and push initial repository

### 0.2 Backend Environment & Dependency Setup

- [ ] Create Python virtual environment: `cd backend && python -m venv venv`
- [ ] Activate venv: `source venv/bin/activate` (Linux/macOS) or `venv\Scripts\activate` (Windows)
- [ ] Install dependencies: `fastapi`, `uvicorn[standard]`, `sqlalchemy>=2.0`, `alembic`, `python-jose[cryptography]`, `passlib[bcrypt]`, `pydantic-settings`, `fpdf2`, `websockets`, `pytest`, `httpx`, `pytest-asyncio`
- [ ] Verify `pip freeze` matches `requirements.txt`
- [ ] Test venv activates cleanly on a fresh clone

### 0.3 Backend Folder Structure

- [ ] Create domain-organized folder structure:
  ```
  backend/
    app/
      main.py
      core/          # settings, security (JWT), config
      db/            # session, base model, init
      models/        # SQLAlchemy models
      schemas/       # Pydantic request/response models
      routers/       # auth.py, seats.py, sessions.py, customers.py, receipts.py
      ws/            # connection_manager.py, ticker.py
      services/      # billing.py, pdf.py
      tests/
    alembic/
    alembic.ini
  ```
- [ ] Add `__init__.py` files to all folders
- [ ] Create `app/main.py` that runs `uvicorn app.main:app --reload`
- [ ] Add `/health` endpoint that returns 200 OK
- [ ] Verify app starts without errors

### 0.4 Frontend Scaffold

- [ ] Create Vite + React project: `npm create vite@latest frontend -- --template react`
- [ ] Install dependencies: `npm install` then `tailwindcss`, `@tanstack/react-query`, `axios`, `react-router-dom`
- [ ] Configure Tailwind (`tailwind.config.js`, `index.css` directives)
- [ ] Set up `src/api/client.ts` (axios instance with base URL + auth header injection)
- [ ] Set up `QueryClientProvider` wrapper in `main.tsx`
- [ ] Verify `npm run dev` shows a blank styled page with Tailwind rendering correctly

### 0.5 Electron Agent Scaffold

- [ ] Initialize agent: `cd agent && npm init -y`
- [ ] Install Electron: `npm install electron --save-dev`
- [ ] Create `main.js` (Electron main process — headless background agent, no UI)
- [ ] Add `package.json` script: `"start": "electron ."`
- [ ] Install `ws` (WebSocket client) and `node-machine-id`
- [ ] Verify `npm start` launches without crashing (no-op for now)

### 0.6 SQLite WAL Configuration

- [ ] In `db/session.py`, configure SQLAlchemy engine with WAL mode:
  - `PRAGMA journal_mode=WAL;`
  - `PRAGMA busy_timeout=5000;`
  - `PRAGMA synchronous=NORMAL;`
- [ ] Verify with `PRAGMA journal_mode;` returning `wal`
- [ ] Add code comments: DB must live on local disk, never NFS/network-mounted path
- [ ] Test two connections writing simultaneously without `OperationalError`

✅ **Done Criteria:** `uvicorn` starts without errors; `npm run dev` shows Tailwind-styled page; Electron agent launches without crashing; SQLite WAL mode is confirmed and working.

---

## Phase 1 — Foundation

> Goal: Implement database models, authentication, and basic seat grid.
> **Prerequisite: Phase 0 must be fully complete before starting this phase.**

### 1.1 Database Models

- [ ] `models/user.py`: `id, username, pin_hash, role (enum: admin/cashier), created_at`
- [ ] `models/seat.py`: `id, name, status (enum: free/occupied/paused), ip_address, agent_token_hash, created_at`
- [ ] `models/customer.py`: `id, name, phone, total_hours, created_at`
- [ ] `models/session.py`: `id, seat_id (FK), customer_id (FK, nullable), start_time, end_time, duration, cost, rate_applied, status (enum: active/paused/completed), paused_seconds_total, created_at`
- [ ] `models/settings.py`: single-row table with `rate_per_minute`
- [ ] Verify all imports resolve without circular import errors

### 1.2 Alembic Migration Setup + Initial Migration

- [ ] Run `alembic init alembic`
- [ ] Point `env.py`'s `target_metadata` at `Base.metadata`
- [ ] Generate first migration: `alembic revision --autogenerate -m "initial schema"`
- [ ] Review generated migration by hand (autogenerate often misses enum types and defaults for SQLite)
- [ ] Apply migration: `alembic upgrade head`
- [ ] Verify round-trip: `alembic downgrade base` then `upgrade head`

### 1.3 JWT Auth Core

- [ ] Create `core/security.py` with:
  - `hash_pin(pin: str) -> str` (passlib bcrypt)
  - `verify_pin(pin: str, pin_hash: str) -> bool`
  - `create_access_token(user_id: int, role: str) -> str`
  - `decode_token(token: str) -> dict`
- [ ] Create `routers/auth.py` with `POST /auth/login` returning `{access_token, role}`
- [ ] Create `core/dependencies.py`:
  - `get_current_user` — decodes bearer token
  - `require_role("admin")` — admin-only route guard
- [ ] Test: valid PIN returns token; expired/tampered token rejected with 401

### 1.4 Seed Script

- [ ] Create `scripts/seed.py`
- [ ] Create admin user with PIN prompted at runtime (never hardcoded)
- [ ] Create N seats named `Seat 1..N`
- [ ] Test: running script against fresh DB allows login immediately

### 1.5 Frontend Auth Flow

- [ ] Create `/login` page posting to `/auth/login`
- [ ] Store token in `sessionStorage` (acceptable for LAN cashier-desk app)
- [ ] Add Axios interceptor: `Authorization: Bearer <token>` on every request
- [ ] Create `RequireAuth` route wrapper (redirects to `/login` when no token)
- [ ] Create `RequireAdmin` route wrapper (admin-only routes)
- [ ] Test: unauthenticated visit to `/dashboard` redirects to `/login`
- [ ] Test: valid login lands on `/dashboard`

### 1.6 Basic Seat Grid Scaffold (static)

- [ ] Create `GET /seats` endpoint (REST list of all seats)
- [ ] Create `SeatGrid` component rendering cards per seat
- [ ] Display: seat name + status color (free = green, occupied = red, paused = yellow)
- [ ] No interactivity yet — just static grid from REST
- [ ] Test: grid renders all seeded seats with correct colors

✅ **Done Criteria:** All models and migrations are committed; JWT auth works with login and route guards; static seat grid renders with correct status colors.

---

## Phase 2 — Core Features

> Goal: Implement all MVP features: live seat status, session timer, billing, customer records, PDF receipts, session history, and remote PC control.
> **Prerequisite: Phase 1 must be fully complete before starting this phase.**

### 2.1 Feature A — Seat Management & Live Status

#### 2.1.1 Backend: WebSocket Connection Manager
- [ ] Create `ws/connection_manager.py`:
  - `ConnectionManager` class tracking connected clients
  - `broadcast(message: dict)` — sends to all connected dashboards
  - Distinguish "dashboard viewer" vs "device agent" connections via `client_type`
- [ ] Create `routers/ws.py`:
  - `@app.websocket("/ws")` endpoint
  - Authenticate via token in query param (`/ws?token=...`)
  - Register connection with manager

#### 2.1.2 Backend: Ticker Background Task
- [ ] Create `ws/ticker.py`:
  - Background `asyncio` task started on app startup
  - Ticks every second
  - Computes elapsed time for all `active` sessions
  - Broadcasts `{type: "tick", session_id, elapsed_seconds}` to all connected clients
  - Handle `paused` sessions: subtract `paused_seconds_total` from elapsed time

#### 2.1.3 Backend: Seat REST APIs
- [ ] Create `routers/seats.py`:
  - `GET /seats` — list all seats (already done in 1.6)
  - `PATCH /seats/{id}` — admin-only (rename or change IP)
  - `POST /seats` — admin-only (create new seat)
  - `DELETE /seats/{id}` — admin-only (remove seat)

#### 2.1.4 Frontend: WebSocket Client
- [ ] Create `ws/useDashboardSocket.ts`:
  - Manages WebSocket connection lifecycle
  - Exponential-backoff reconnect
  - Shared store/context for live seat/timer state
- [ ] Render `tick` events directly (no local timer math)
- [ ] Show `disconnected` banner when WS drops

#### 2.1.5 Frontend: SeatGrid Live Upgrade
- [ ] Upgrade `SeatGrid` to subscribe to WS store
- [ ] REST gives initial state on page load
- [ ] WS keeps state current after that
- [ ] Test: opening two windows, starting session in one updates other within ~1s

### 2.2 Feature B — Authentication & Roles (Enforcement)

- [ ] Apply `require_role("admin")` to:
  - `PATCH /seats/{id}`
  - `POST /seats`
  - `DELETE /seats/{id}`
  - `GET /reports/*` (history/revenue views)
- [ ] Frontend: hide admin nav items for cashier role (UI hiding is UX, not security)
- [ ] Test: cashier token used directly via curl returns 403 on admin routes

### 2.3 Feature C — Live Session Timer & Session Lifecycle

#### 2.3.1 Backend: Session Router
- [ ] Create `routers/sessions.py`:
  - `POST /sessions` `{seat_id, customer_id?}` → creates session, `status=active`, sets seat `occupied`
  - `POST /sessions/{id}/pause` → `status=paused`, seat `paused`, freeze elapsed time
  - `POST /sessions/{id}/resume` → `status=active`, seat `occupied`
  - `POST /sessions/{id}/checkout` → triggers billing (see 2.4)
  - `GET /sessions/{id}` → current session detail

#### 2.3.2 Database Updates
- [ ] Add `paused_seconds_total` column to `Sessions` table
- [ ] On pause: store current elapsed time as baseline
- [ ] On resume: add pause duration to `paused_seconds_total`
- [ ] Ticker: `elapsed = now - start_time - paused_seconds_total`

#### 2.3.3 Frontend: Active Session View
- [ ] Create `/seats/:id` route
- [ ] Big timer display driven entirely by `tick` WS events
- [ ] Start / Pause / Resume / End Session buttons
- [ ] Test: pausing 2 minutes and resuming adds 0 billable minutes
- [ ] Test: disconnecting and reconnecting shows correct elapsed time

### 2.4 Feature D — Automated Billing

#### 2.4.1 Billing Service
- [ ] Create `services/billing.py`:
  - Pure function: `calculate_cost(duration_seconds: int, rate_per_minute: Decimal) -> Decimal`
  - Rounds up to next minute (0s → 0, 59s → 1, 60s → 1, 61s → 2)
  - Use `Decimal`, never `float`

#### 2.4.2 Checkout Integration
- [ ] In `POST /sessions/{id}/checkout`:
  - Set `end_time = now`
  - Compute `duration = end_time - start_time - paused_seconds_total`
  - Compute `cost = calculate_cost(duration, rate_per_minute)`
  - Snapshot `rate_applied` in session
  - Set `status=completed`, free seat
  - Generate PDF receipt (see 2.6)
  - Broadcast seat-free update

#### 2.4.3 Settings Table
- [ ] Create `Settings` table with single row: `rate_per_minute`
- [ ] Add admin endpoint: `PATCH /settings/rate` (admin-only)
- [ ] Load rate from DB on checkout (with fallback default if not set)

#### 2.4.4 Frontend Checkout Modal
- [ ] Show computed duration and cost before finalizing
- [ ] Confirm/cancel buttons
- [ ] Test: 0s → 0 cost; 59s → 1 minute; 60s → 1 minute; 61s → 2 minutes

### 2.5 Feature E — Customer Records

#### 2.5.1 Backend: Customer Router
- [ ] Create `routers/customers.py`:
  - `POST /customers` `{name, phone}`
  - `GET /customers?search=` (search by phone or name)
  - `GET /customers/{id}` → detail + session history
  - `PATCH /customers/{id}`

#### 2.5.2 Customer Update on Checkout
- [ ] On session checkout, increment `Customers.total_hours` by `duration`
- [ ] Note: `total_hours` tracks actual play time (not rounded-up billing time)

#### 2.5.3 Frontend Customer Integration
- [ ] Customer-lookup/quick-add field on "Start Session" flow
- [ ] `/customers` page: searchable list + detail view with visit history
- [ ] Test: checking out known customer increments `total_hours` correctly

### 2.6 Feature F — PDF Receipts

#### 2.6.1 PDF Service
- [ ] Create `services/pdf.py` using `fpdf2`
- [ ] Generate receipt with: seat name, customer name (or "Walk-in"), start/end time, duration, rate applied, total cost

#### 2.6.2 Receipt API
- [ ] `GET /sessions/{id}/receipt` → streams generated PDF
- [ ] Generate-on-demand (simpler for MVP; revisit if re-printing needed)

#### 2.6.3 Frontend Receipt Printing
- [ ] "Print Receipt" button on checkout confirmation
- [ ] Opens PDF in new tab / triggers download
- [ ] Test: receipt opens correctly in standard PDF viewer

### 2.7 Feature G — Session History

#### 2.7.1 Backend History Endpoints
- [ ] Extend `routers/sessions.py`:
  - `GET /sessions?status=completed&from=&to=&seat_id=&customer_id=` (filterable, paginated)
  - `GET /reports/summary?from=&to=` → total revenue, total sessions, total hours (admin-only)
- [ ] Add DB index on `(status, start_time)` for performance

#### 2.7.2 Frontend History Page
- [ ] Create `/history` route (admin-only)
- [ ] Filterable/paginated table of past sessions
- [ ] Summary stats header (total revenue, total sessions, total hours)
- [ ] Test: filtering by date range and seat returns expected subset

### 2.8 Feature H — Remote PC Control (Electron Agent)

#### 2.8.1 Backend: Agent Auth
- [ ] Create `core/agent_auth.py`:
  - `issue_agent_token(seat_id: int) -> str` (JWT signed with backend secret, `sub=seat_id`, long expiry)
  - `verify_agent_token(token: str) -> dict` (validates signature and expiry)
- [ ] Update `Seats` model: add `agent_token_hash` column (store hash, never raw token)
- [ ] Store token hash in `Seats.agent_token_hash`

#### 2.8.2 Backend: Command Routing
- [ ] Extend `routers/seats.py`:
  - `POST /seats/{id}/command` `{action: lock|unlock|restart}`
  - Admin/cashier trigger
  - Forward command over existing WS connection to that seat's agent
  - Timeout/failure handling if no ack comes back

#### 2.8.3 Backend: WS Connection Type Distinction
- [ ] In `ws/connection_manager.py`:
  - Accept `client_type` claim in token (`dashboard` vs `agent`)
  - `agent` connections register with their `seat_id`
  - Dashboard connections receive broadcasts; agents receive commands

#### 2.8.4 Agent: Core Implementation
- [ ] `agent/main.js`: connect to backend WS endpoint as device client
- [ ] Authenticate with token obtained during installation
- [ ] Listen for `{action}` commands
- [ ] Execute OS commands:
  - `lock`: `rundll32.exe user32.dll,LockWorkStation` (Windows)
  - `restart`: `shutdown /r`
  - `unlock`: depends on kiosk-shell assumption (see note)

#### 2.8.5 Agent: Installation & Token Provisioning
- [ ] Create `agent/install.js` or setup CLI
- [ ] Generate device token at install time
- [ ] Persist token locally via `electron-safeStorage` (encrypted, never plaintext)
- [ ] Register token with backend (`POST /agents/register` endpoint)
- [ ] Backend stores hash in `Seats.agent_token_hash`

#### 2.8.6 Frontend Controls
- [ ] Add Lock / Unlock / Restart buttons on `ActiveSessionView`
- [ ] Add same buttons to seat card (or context menu)
- [ ] Optimistic state: "sending command..." then success/failure
- [ ] Timeout/failure state if no ack within ~5 seconds

#### 2.8.7 Test Agent Auth
- [ ] Valid token → agent connection accepted
- [ ] Tampered token → rejected at WS handshake
- [ ] Token for different seat than claimed → rejected
- [ ] Command sent to seat 3 only reaches seat 3's agent

> **⚠️ Critical Assumption**: "unlock" is interpreted as unlocking a kiosk-shell lock screen, not bypassing Windows login screen with no credentials. This must be confirmed with the team before agent-side work begins — it's the single biggest unresolved ambiguity in the README.

✅ **Done Criteria:** All MVP features are implemented and tested: seat status syncs live across clients; session timer survives disconnects; billing is deterministic and unit-tested; customer records track visit history; PDF receipts generate correctly; history page shows filtered sessions; remote PC commands reach the correct agent.

---

## Phase 3 — Integrations

> Goal: Confirm no external service dependencies for MVP. This phase is intentionally minimal.
> **Prerequisite: Phase 2 must be fully complete before starting this phase.**

### 3.1 Audit External Dependencies

- [ ] Review codebase for accidental external API calls (analytics, CDN fonts, etc.)
- [ ] Remove any external network dependencies
- [ ] Test app functions fully with LAN internet disconnected
- [ ] Document that no third-party integrations are required for MVP

✅ **Done Criteria:** App works with internet unplugged; no external API calls are made.

---

## Phase 4 — Testing

> Goal: Automated tests cover every pipeline stage. `pytest` passes cleanly.
> **Prerequisite: Phase 2 must be fully complete before starting this phase.**

### 4.1 Unit Tests — Billing Logic

- [ ] Create `tests/test_billing.py`
- [ ] Test: 0 seconds → 0 cost
- [ ] Test: 59 seconds → rounds up to 1 minute
- [ ] Test: 60 seconds → exactly 1 minute (not 2)
- [ ] Test: 61 seconds → 2 minutes
- [ ] Test: large durations (e.g., 3601 seconds)
- [ ] Test: zero rate → 0 cost
- [ ] Test: parametrized sweep across boundaries near every minute up to 10 minutes
- [ ] Achieve 100% branch coverage on `billing.py`

### 4.2 Unit Tests — Auth & Role Enforcement

- [ ] Create `tests/test_auth.py`
- [ ] Test: valid token → 200 on protected route
- [ ] Test: expired token → 401
- [ ] Test: tampered token → 401
- [ ] Test: admin token → 200 on admin route
- [ ] Test: cashier token → 403 on admin route

### 4.3 Integration Tests — Session Lifecycle

- [ ] Create `tests/test_sessions.py`
- [ ] Use `httpx.AsyncClient` against FastAPI app with test SQLite DB (isolated, throwaway)
- [ ] Test: start → pause → resume → checkout end-to-end
- [ ] Assert: seat status transitions (free → occupied → paused → occupied → free)
- [ ] Assert: final cost correct
- [ ] Assert: customer total_hours incremented correctly (exact duration, not rounded)

### 4.4 WebSocket Integration Tests

- [ ] Create `tests/test_ws.py`
- [ ] Use FastAPI's `TestClient` WebSocket support
- [ ] Test: starting session via REST produces `seat_update` broadcast
- [ ] Test: ticker produces `tick` events at expected cadence
- [ ] Use time-mocking (don't actually sleep real seconds)

### 4.5 Agent Auth Integration Tests

- [ ] Create `tests/test_agent_auth.py`
- [ ] Test: valid token → WS connection accepted
- [ ] Test: tampered token → WS connection rejected
- [ ] Test: token for different seat → rejected
- [ ] Test: command routing reaches correct agent

### 4.6 Frontend Component Tests

- [ ] Install Vitest + React Testing Library
- [ ] Test: `SeatGrid` renders correct status colors
- [ ] Test: `ActiveSessionView` timer rendering (mock WS hook)
- [ ] Test: login form validation states
- [ ] Test: checkout modal shows correct cost

### 4.7 End-to-End Manual Testing Checklist

Perform on real LAN hardware before each milestone demo:

- [ ] Two browser windows show synced seat status within ~1s
- [ ] Backend restart mid-session → dashboard reconnects automatically, timer resumes correctly
- [ ] Pause/resume produces correct non-billed gap
- [ ] Checkout produces correct, printable PDF receipt
- [ ] Lock/unlock/restart commands reach correct seat's agent only
- [ ] Cashier role cannot access admin-only pages or API routes
- [ ] App works fully with LAN external internet unplugged

✅ **Done Criteria:** `pytest` passes with 0 failures; frontend tests pass; manual E2E checklist passes.

---

## Phase 5 — Deployment

> Goal: Production-ready build with CI pipeline, security hardening, and deployment documentation.
> **Prerequisite: Phase 4 must be fully complete before starting this phase.**

### 5.1 Production Build Configuration

- [ ] Build frontend: `npm run build` in `frontend/`, output to `frontend/dist`
- [ ] Mount `StaticFiles(directory="../frontend/dist")` in `app/main.py`
- [ ] Serve all non-`/api`, non-`/ws` routes from static build
- [ ] Set environment-based config via `pydantic-settings`:
  - `.env` file for `SECRET_KEY`, `DATABASE_URL`, `RATE_PER_MINUTE` default
  - Never commit JWT secret key
- [ ] Test: single `uvicorn` process serves both API and built frontend on one port

### 5.2 CI Pipeline

- [ ] Create `.github/workflows/ci.yml`
- [ ] Backend job: `pytest` with coverage
- [ ] Frontend job: `npm run build && npm run test`
- [ ] Lint/type-check pass on every PR
- [ ] Test: PR with failing test is blocked from merge

### 5.3 Logging

- [ ] Add structured logging to backend
- [ ] Log every: session start/pause/resume/checkout
- [ ] Log every: agent command sent and its ack/timeout
- [ ] Log every: auth failure
- [ ] Configure `logging.handlers.RotatingFileHandler` for log rotation
- [ ] Test: session lifecycle can be reconstructed from logs alone

### 5.4 Security Pass Before Deployment

- [ ] JWT secret key is environment-sourced (not hardcoded)
- [ ] PINs hashed with bcrypt (never stored or logged in plaintext)
- [ ] Failed login attempts don't leak whether username exists
- [ ] Agent tokens stored hashed server-side
- [ ] Agent persists token via `safeStorage` (not plaintext JSON)
- [ ] Electron agent has `nodeIntegration: false`, `contextIsolation: true`
- [ ] CORS restricted to actual LAN origins (not `*`)
- [ ] All money math uses `Decimal` (confirmed via TASK-041)
- [ ] DB file permissions restrict access to service account
- [ ] **All boxes checked before deployment**

### 5.5 Backup Strategy

- [ ] Set up scheduled copy of SQLite DB file
- [ ] Copy WAL/SHM files together as consistent set
- [ ] Timestamped backup at least daily
- [ ] Verify backup is restorable

### 5.6 Deployment Runbook

- [ ] Write ops doc covering:
  - Installing backend on fresh venue machine
  - Installing agent on each gaming PC
  - Initial setup (seeding DB, setting admin PIN)
  - Starting/stopping services
  - Troubleshooting common issues
- [ ] Test: teammate unfamiliar with project can follow runbook without asking questions

✅ **Done Criteria:** CI pipeline is green; production build tested on real LAN topology; security checklist fully passed; runbook works for fresh install.

---

## Final Checklist Before v1.0 Ship

- [ ] All phases (0 through 5) completed with all checkboxes checked
- [ ] `pytest` passes with 0 failures
- [ ] Manual E2E checklist passed on real LAN hardware
- [ ] App runs on Windows (both backend on server PC and agent on gaming PCs)
- [ ] No API keys or secrets appear in logs
- [ ] PDF receipts open correctly in standard PDF viewer
- [ ] Free/occupied/paused seat states sync live across all connected clients
- [ ] Session timer survives backend restarts
- [ ] Remote PC commands reach correct seat's agent only
- [ ] Admin vs Cashier role enforcement verified at API layer
- [ ] WAL mode + busy_timeout configured and verified
- [ ] Deployment runbook tested by a teammate
- [ ] Backup strategy in place and verified restorable

---

## Blockers & Risks

| Risk | Likelihood | Impact | Mitigation |
| ---- | ---------- | ------ | ---------- |
| Ambiguity around "unlock" behavior on kiosk-shell machines | High | High | Resolve with team before Week 5; document the exact expected behavior |
| SQLite WAL concurrency under multi-cashier load | Medium | Medium | Set busy_timeout aggressively; monitor for `database is locked` errors; queue writes if needed |
| Electron agent auth token provisioning flow | Medium | Medium | Test token issuance and rotation flow thoroughly; include in runbook |
| LAN network configuration (static IPs, firewall) | Medium | Low | Document prerequisites clearly; test on actual venue network before go-live |

**Timeline:** ~6 weeks for one junior engineer at 25-30 focused hours/week.

---