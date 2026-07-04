# Nexus Deployment Runbook

> Target platform: Windows (venue server PC + gaming PCs for agents)

---

## Prerequisites

- Python 3.12+
- Node.js 20+
- Git
- Windows 10/11

---

## 1. Install Backend

```powershell
# Clone the repository
git clone <repo-url> nexus
cd nexus

# Create Python virtual environment
cd backend
python -m venv venv
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### 1.1 Configure Environment

```powershell
# Copy the example env file
copy .env.example .env

# Edit .env and set a strong SECRET_KEY
# Generate one with:
# python -c "import secrets; print(secrets.token_hex(32))"
```

### 1.2 Initialize Database

```powershell
# Run Alembic migrations
alembic upgrade head

# Seed the database (creates admin user + seats)
python scripts/seed.py
```

You will be prompted to set an admin PIN.

### 1.3 Run the Backend

```powershell
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`.

---

## 2. Install Frontend

```powershell
cd frontend
npm install

# Build for production
npm run build
```

The built SPA is output to `frontend/dist/`. The backend serves this automatically via `StaticFiles`.

---

## 3. Install Agent (Gaming PCs)

```powershell
cd agent
npm install

# Configure agent with backend URL and token security
npm run config
```

Follow the prompts to register the agent with the backend.

---

## 4. Backup Strategy

Run backups daily via scheduled task (Windows Task Scheduler) or cron:

```powershell
# Windows PowerShell
.\scripts\backup.ps1

# Bash/Linux
./scripts/backup.sh
```

Backups are stored in `backups/` with a date-time stamp. Files older than 7 days are automatically cleaned up.

---

## 5. Troubleshooting

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| `database is locked` | Multiple writers on SQLite | Check `busy_timeout` is set (default 5000ms). Ensure no other process holds the DB open. |
| `Event loop is closed` | Background task accessing a closed loop | Restart the server; ensure broadcast_later checks `loop.is_closed()`. |
| Frontend shows blank page | Build not generated | Run `npm run build` in `frontend/`. |
| CORS errors | Wrong `CORS_ORIGINS` | Update `CORS_ORIGINS` in `.env` to match the frontend URL. |
| Agent can't connect | Wrong backend URL or firewall | Verify `http://<backend-ip>:8000/ws` is reachable from the gaming PC. |

---

## 6. Quick Reference

```powershell
# Start backend (dev — excludes DB/log files to prevent reload loop)
.\venv\Scripts\activate
uvicorn app.main:app --reload --reload-exclude "*.db*" --reload-exclude "*.log"

# Start backend (production — no reload, single process)
.\venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 8000

# Start frontend dev server
cd frontend && npm run dev

# Run backend tests
cd backend && pytest app/tests/ -v

# Run frontend tests
cd frontend && npm run test

# Build frontend for production
cd frontend && npm run build

# Run backup
.\scripts\backup.ps1
```
