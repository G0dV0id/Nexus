# Nexus

Nexus is a real-time management platform for gaming venues. It gives staff a live view of gaming seats and sessions, calculates session charges, and generates PDF receipts at checkout.

The project grew out of a practical question: what would it take to manage the day-to-day operation of a small gaming cafe with one coherent system, rather than a collection of spreadsheets and disconnected tools?

## Current status

The core venue-management workflow is working. The Electron desktop-agent integration is still in progress; remote PC control should be treated as experimental and is not a completed feature.

## What it does

- **Live seat dashboard:** view seats and their current availability.
- **Session management:** start and stop customer sessions from the dashboard.
- **Server-synchronised timers:** FastAPI WebSockets distribute session state and timer updates to connected dashboards.
- **Per-minute billing:** calculate a session charge from its duration and configured rate.
- **Customer records:** associate sessions with customer information and retain visit history.
- **PDF receipts:** generate a receipt at checkout.
- **Desktop-agent experiment:** an Electron agent connects to the backend and currently handles a limited set of workstation commands. This integration is not yet a finished remote-management feature.

## Why I built it

I wanted to learn how several parts of a product fit together under real operational constraints:

- keeping browser views consistent when session state changes;
- modelling seats, customers, and sessions in a relational database;
- separating billing rules from UI code;
- handling real-time updates with WebSockets;
- generating useful business documents; and
- exploring the boundary between a web service and a native desktop process.

The main lesson so far is that the difficult part is not rendering a dashboard. It is keeping the underlying state and business rules consistent across the system.

## Architecture

```text
React dashboard
   | REST API + WebSocket
   v
FastAPI application
   | SQLAlchemy
   v
SQLite database

Electron desktop agent
   | WebSocket connection
   v
FastAPI application
```

The backend serves both HTTP endpoints and WebSocket connections. SQLite is used for local, single-venue development; the project is not currently presented as a multi-venue or horizontally scaled deployment.

## Technology

| Area | Tools |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Query |
| Backend | Python, FastAPI |
| Persistence | SQLite, SQLAlchemy, Alembic |
| Real-time communication | WebSockets |
| Desktop integration (in progress) | Electron |
| Receipts | fpdf2 |
| End-to-end testing | Playwright |

## Run locally

### Requirements

- Python 3.11+
- Node.js 18+

### Backend

```bash
cd backend
python -m venv .venv
# Activate the environment:
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

### Frontend

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

### Desktop agent

The Electron agent lives in `agent/`. Its connection configuration and command support are still being developed, so it should not be treated as a production-ready workstation client.

## Known limitations and next work

- Finish and harden the Electron agent integration, including configuration, authentication, and reliable connection handling.
- Replace any development-only connection settings with deployment configuration.
- Add and validate end-to-end test coverage for the main cashier workflows.
- Add genuine screenshots or a short demo once the interface and flows are ready to show.
- Revisit persistence and deployment architecture before attempting multi-venue operation.

## License

Apache-2.0. See [LICENSE](LICENSE).
