# Phase 0 — Project Setup Design

## Overview
Bootstrap the repository structure for the Nexus internet café management system. This phase creates the three project components (backend, frontend, agent), configures the database in WAL mode, and verifies everything starts cleanly.

## 0.1 Repository Skeleton
- Create `backend/`, `frontend/`, `agent/` top-level directories.
- Update `.gitignore` with Python venv, node_modules, `*.db`, `.env`, `dist/`, `build/`.
- Confirm `README.md` and `LICENSE` are in place.

## 0.2 Backend Environment
- Create Python virtual environment inside `backend/`.
- Install the full dependency list: `fastapi`, `uvicorn[standard]`, `sqlalchemy>=2.0`, `alembic`, `python-jose[cryptography]`, `passlib[bcrypt]`, `pydantic-settings`, `fpdf2`, `websockets`, `pytest`, `httpx`, `pytest-asyncio`.
- Generate `requirements.txt` via `pip freeze`.
- Create the domain folder structure (`app/`, `core/`, `db/`, `models/`, etc.) with `__init__.py`.

## 0.3 Backend Scaffold
- Create `app/main.py` with a `/health` endpoint returning `200 OK`.
- Ensure `uvicorn` starts without errors.

## 0.4 Frontend
- Scaffold with Vite + React template.
- Install `tailwindcss`, `@tanstack/react-query`, `axios`, `react-router-dom`.
- Configure Tailwind (config + CSS directives).
- Set up `src/api/client.ts` with a base Axios instance.
- Add `QueryClientProvider` in `main.tsx`.
- Verify `npm run dev` produces a blank, Tailwind-styled page.

## 0.5 Electron Agent
- Initialize with `npm init -y`.
- Install `electron`, `ws`, `node-machine-id`.
- Create `main.js` (headless background agent).
- Add start script to `package.json`.
- Verify `npm start` launches without crashing.

## 0.6 SQLite WAL
- Configure SQLAlchemy engine with `PRAGMA journal_mode=WAL`, `busy_timeout=5000`, `synchronous=NORMAL`.
- Add comments that DB must be on local disk, never NFS/network-mounted.
