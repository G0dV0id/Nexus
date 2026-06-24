# Nexus

> **The Operating System for Gaming Venues** — real-time seat management, billing, and remote PC control for gaming cafes.

![Status](https://img.shields.io/badge/status-in%20development-yellow)
![Python](https://img.shields.io/badge/backend-FastAPI-009688)
![React](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61DAFB)
![License](https://img.shields.io/badge/license-MIT-blue)

---

## What is Nexus?

Nexus is a LAN-based management platform for gaming cafes. A cashier or admin opens a single dashboard and sees every seat in the venue as a live tile — free, occupied, or paused — with a server-synced timer running on each active session. From that same dashboard, staff can start and stop sessions, calculate bills automatically, print receipts, and remotely lock, unlock, or restart the physical gaming PC tied to any seat.

It's built to look and behave like software a real gaming cafe could deploy tomorrow — not a CRUD demo or a tutorial clone.

## Why this project exists

Most student portfolio projects in this space default to an image captioning app or another thin wrapper around a pretrained model — easy to build, hard to differentiate. Nexus was chosen instead because it forces engineering breadth across five areas at once: full-stack web development, real-time systems, relational data modeling, billing/business logic, and a native desktop agent that bridges a web backend to physical hardware. That combination is the signal — it's meant to demonstrate the ability to ship a complete, coherent product, not just a feature.

## Demo

*Screenshots / architecture walkthrough / demo video go here once built.*

| Seat Grid Dashboard | Active Session + Timer | Checkout & Receipt |
|---|---|---|
| `screenshot-1.png` | `screenshot-2.png` | `screenshot-3.png` |

---

## Features

| Feature | Description |
|---|---|
| 🔐 **Role-based Auth** | Admin and Cashier roles, JWT-authenticated |
| 🪑 **Seat Management** | Visual seat grid with live active/inactive status |
| ⏱️ **Live Session Timer** | Server-authoritative timer, synced to every dashboard via WebSocket |
| 💳 **Automated Billing** | Per-minute rate calculation, computed automatically on checkout |
| 👤 **Customer Records** | Phone number, visit history, total hours played |
| 🧾 **PDF Receipts** | Printable invoice generated at checkout |
| 📊 **Session History** | Past sessions, revenue, and duration stats |
| 🖥️ **Remote PC Control** | Lock, unlock, and restart any gaming PC from the dashboard via a lightweight desktop agent |

---

## Tech Stack

### Frontend
- **React** — dashboard UI
- **Vite** — dev server / build tool
- **TailwindCSS** — styling
- **React Query** — API state management

### Backend
- **FastAPI** — REST API + WebSocket server
- **SQLAlchemy** — ORM
- **Alembic** — database migrations
- **SQLite (WAL mode)** — local database, write-ahead logging enabled so dashboard reads don't block on session/billing writes

### Real-Time Layer
- **WebSockets** (native FastAPI) — seat status, live timers, dashboard sync

### Desktop Agent
- **Electron** — runs on each gaming PC; handles lock, unlock, and restart commands from the backend

### Other
- **fpdf2** — PDF receipt generation (pure Python, no system dependencies — important for a venue PC that may be running Windows)

---

## Architecture

```
                 React Dashboard
                        │
                REST + WebSocket
                        │
                  FastAPI Server
                        │
              SQLAlchemy + Alembic
                        │
              SQLite (WAL mode)
                        │
                 WebSocket Layer
                        │
        Electron Agents (authenticated)
                        │
            Gaming PCs / Workstations
```

A single FastAPI process serves both REST and WebSocket traffic — no separate real-time service or message broker needed at this scale. Each Electron agent authenticates to the backend with a signed token issued at install time, so lock/unlock/restart commands can't be spoofed by anything else on the LAN.

---

## Database Schema

```
Users
├── id
├── username
├── pin_hash
├── role
└── created_at

Seats
├── id
├── name
├── status
├── ip_address
└── created_at

Customers
├── id
├── name
├── phone
└── total_hours

Sessions
├── id
├── seat_id      → Seats.id
├── customer_id  → Customers.id
├── start_time
├── end_time
├── duration
├── cost
└── status
```

---

## Getting Started

### Prerequisites
- Python 3.11+
- Node.js 18+
- A LAN with static IP reservations for each gaming PC

### Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

### Frontend setup

```bash
cd frontend
npm install
npm run dev
```

### Electron agent setup

```bash
cd agent
npm install
npm start
```

> Each agent must be configured with the backend URL and its signed authentication token before it can receive lock/unlock/restart commands.

---

## Roadmap

The MVP above covers the core operational loop. Planned expansion, in order:

- **Phase 2** — Food & drink POS, inventory tracking, advanced billing
- **Phase 3** — Membership system, wallets, loyalty programs, time packages
- **Phase 4** — PC health monitoring, shift management, reservations, broadcast announcements
- **Phase 5** — Tournament management, analytics dashboard, revenue reports
- **Phase 6** — Online booking, SMS/WhatsApp integration, multi-location support, PostgreSQL migration

---

## Design Decisions Worth Knowing

- **SQLite + WAL, not Postgres (yet):** WAL mode lets dashboard reads proceed without blocking on session/billing writes, which covers a single-venue deployment comfortably. Postgres migration is scoped for Phase 6, once multi-location support is actually needed.
- **Timer sync has no client-side prediction:** the server pushes the authoritative time every second; clients render the last known value and show a "reconnecting" state on drop, rather than guessing the time locally. Simpler and harder to desync.
- **Billing rounds up to the next minute**, calculated as an isolated, unit-tested function — the one piece of logic in this codebase that has zero tolerance for ambiguity.
- **Remote PC control uses a custom Electron agent**, not a smart-plug/hardware solution (the approach most commercial cafe software takes). It's the harder path, but it's also the differentiator.

---

## License

MIT — see [LICENSE](LICENSE) for details.

## Author

Built by Shashwat as part of an ongoing exploration of full-stack, real-time, and systems-level engineering.
