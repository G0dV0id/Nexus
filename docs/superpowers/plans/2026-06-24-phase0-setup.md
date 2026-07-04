# Phase 0 — Project Setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Initialize the repository, set up all three project components (backend, frontend, agent), and configure the database with WAL mode.

**Architecture:** Three-tier setup — Python FastAPI backend with SQLite (WAL mode), Vite + React + Tailwind frontend, and headless Electron agent. Each component is independently bootable after this phase.

**Tech Stack:** Python 3.x, FastAPI, SQLAlchemy 2.0, Alembic, React 18+ via Vite, Tailwind CSS, Electron, SQLite (WAL mode)

## Global Constraints
- Backend DB must live on local disk, never NFS/network-mounted path.
- All three components (`backend/`, `frontend/`, `agent/`) must be independently startable after Phase 0.
- `.gitignore` must exclude Python venv, node_modules, `*.db`, `.env`, `dist/`, `build/`.

---

### Task 1: Repository Skeleton & `.gitignore`

**Files:**
- Modify: `.gitignore`
- Modify: `README.md`

**Interfaces:**
- Produces: `backend/`, `frontend/`, `agent/` directories for later tasks.

- [ ] **Step 1: Update `.gitignore`**

```gitignore
# Python
venv/
__pycache__/
*.pyc
*.pyo
*.pyd
.Python
*.egg-info/
dist/
build/

# Node
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
package-lock.json
yarn.lock

# Environment
.env
.env.local
.env.*.local

# IDE
.vscode/
.idea/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Database
*.db
*.db-shm
*.db-wal
*.sqlite
*.sqlite3

# Build outputs
frontend/dist/
frontend/build/
```

- [ ] **Step 2: Update `README.md`**

Add a brief description of what the project is and its three components. Keep it minimal — one or two sentences.

- [ ] **Step 3: Create the three top-level directories**

```bash
mkdir -p backend frontend agent
git add .gitignore README.md
git commit -m "chore: Phase 0 scaffold — directories and .gitignore"
```

---

### Task 2: Backend Environment & Dependencies

**Files:**
- Create: `backend/venv/` (via python -m venv)
- Create: `backend/requirements.txt`

**Interfaces:**
- Consumes: None
- Produces: `backend/venv/`, locked `requirements.txt`

- [ ] **Step 1: Create and activate virtual environment**

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

- [ ] **Step 2: Install all Phase 0 + future dependencies**

```bash
pip install "fastapi[standard]" "uvicorn[standard]" "sqlalchemy>=2.0" alembic "python-jose[cryptography]" "passlib[bcrypt]" pydantic-settings fpdf2 websockets pytest httpx pytest-asyncio
```

- [ ] **Step 3: Lock dependencies**

```bash
pip freeze > requirements.txt
```

- [ ] **Step 4: Verify venv activates cleanly**

```bash
deactivate
source venv/bin/activate
python -c "import fastapi; print(fastapi.__version__)"
```

Expected: prints FastAPI version without error.

- [ ] **Step 5: Commit**

```bash
git add backend/requirements.txt
git commit -m "chore: backend dependencies locked"
```

---

### Task 3: Backend Folder Structure

**Files:**
- Create: `backend/app/__init__.py`
- Create: `backend/app/main.py`
- Create: `backend/app/core/__init__.py`
- Create: `backend/app/db/__init__.py`
- Create: `backend/app/models/__init__.py`
- Create: `backend/app/schemas/__init__.py`
- Create: `backend/app/routers/__init__.py`
- Create: `backend/app/ws/__init__.py`
- Create: `backend/app/services/__init__.py`
- Create: `backend/app/tests/__init__.py`
- Create: `backend/alembic.ini` (placeholder)
- Create: `backend/alembic/__init__.py` (placeholder)

**Interfaces:**
- Consumes: None
- Produces: All package directories in place for future tasks.

- [ ] **Step 1: Create the folder structure and `__init__.py` files**

```bash
cd backend
mkdir -p app/{core,db,models,schemas,routers,ws,services,tests} alembic
touch app/__init__.py app/main.py app/core/__init__.py app/db/__init__.py app/models/__init__.py app/schemas/__init__.py app/routers/__init__.py app/ws/__init__.py app/services/__init__.py app/tests/__init__.py alembic.ini
touch alembic/__init__.py
```

- [ ] **Step 2: Write `backend/app/main.py`**

```python
from fastapi import FastAPI

app = FastAPI(title="Nexus API")

@app.get("/health")
def health_check():
    return {"status": "ok"}
```

- [ ] **Step 3: Verify app starts**

```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

In another terminal:
```bash
curl http://localhost:8000/health
```

Expected: `{"status":"ok"}`

- [ ] **Step 4: Commit**

```bash
git add backend/app backend/alembic backend/alembic.ini
git commit -m "chore: backend folder structure and /health endpoint"
```

---

### Task 4: SQLite WAL Configuration

**Files:**
- Create: `backend/app/db/session.py`
- Create: `backend/app/db/base.py`

**Interfaces:**
- Consumes: None
- Produces: `engine`, `SessionLocal`, `Base`, `get_db()` for all DB-dependent tasks.

- [ ] **Step 1: Write `backend/app/db/base.py`**

```python
from sqlalchemy.orm import DeclarativeBase

class Base(DeclarativeBase):
    pass
```

- [ ] **Step 2: Write `backend/app/db/session.py`**

```python
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, Session
from .base import Base

# IMPORTANT: DB file must be on local disk. Never place the DB on an
# NFS filesystem, network-mounted path, or remote drive. WAL mode does
# not work on those.
DATABASE_URL = "sqlite:///./nexus.db"

# https://docs.sqlalchemy.org/en/20/dialects/sqlite.html#uri-connections
def _set_wal_and_timeouts(conn):
    conn.execute(text("PRAGMA journal_mode=WAL;"))
    conn.execute(text("PRAGMA busy_timeout=5000;"))
    conn.execute(text("PRAGMA synchronous=NORMAL;"))

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    # WAL mode is set on each connection via event listener below
)

# Run PRAGMAs on each new connection to ensure WAL mode
from sqlalchemy import event
event.listen(engine, "connect", lambda conn, record: _set_wal_and_timeouts(conn))

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

- [ ] **Step 3: Verify WAL mode is active**

```bash
cd backend
source venv/bin/activate
python -c "
from app.db.sessionitutionsession.commit()

from app.db.session import engine
from sqlalchemy import text
with engine.connect() as conn:
    result = conn.execute(text('PRAGMA journal_mode;'))
    print(result.scalar())
"
```

Expected: `wal`

- [ ] **Step 4: Commit**

```bash
git add backend/app/db/session.py backend/app/db/base.py
git commit -m "chore: configure SQLite in WAL mode with PRAGMAs"
```

---

### Task 5: Frontend Scaffold (Vite + React + Tailwind)

**Files:**
- Create: `frontend/` (via `npm create vite`)
- Modify: `frontend/tailwind.config.js`
- Modify: `frontend/src/index.css`
- Create: `frontend/src/api/client.ts`
- Modify: `frontend/src/main.tsx`

**Interfaces:**
- Consumes: None
- Produces: `npm run dev` shows a blank, Tailwind-styled page.

- [ ] **Step 1: Scaffold Vite + React**

```bash
cd frontend
npm create vite@latest . -- --template react-ts
npm install
cd ..
```

- [ ] **Step 2: Install Tailwind and related packages**

```bash
cd frontend
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

- [ ] **Step 3: Configure Tailwind**

`tailwind.config.js`:
```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

- [ ] **Step 4: Configure `src/index.css`**

Replace entire `src/index.css` with:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 5: Create `src/api/client.ts`**

```typescript
import axios from "axios";

const client = axios.create({
  baseURL: "http://localhost:8000",
  headers: {
    "Content-Type": "application/json",
  },
});

client.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default client;
```

- [ ] **Step 6: Install react-query and react-router-dom**

```bash
cd frontend
.

```

`frontend/src/main.tsx`:
```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "./App.tsx";
import "./index.css";

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>
);
```

- [ ] **Step 7: Verify Tailwind renders**

Edit `frontend/src/App.tsx` to show a simple Tailwind-styled element (e.g., a centered blue `Hello Nexus`):

- [ ] **Step 8: Commit**

```bash
git add frontend/
git commit -m "chore: frontend scaffold with Vite, React, Tailwind, and QueryClient"
```

---

### Task 6: Electron Agent Scaffold

**Files:**
- Create: `agent/package.json`
- Create: `agent/main.js`

**Interfaces:**
- Consumes: None
- Produces: `npm start` launches without crashing.

- [ ] **Step 1: Initialize agent**

```bash
cd agent
npm init -y
```

- [ ] **Step 2: Install dependencies**

```bash
npm install -D electron
npm install ws node-machine-id
```

- [ ] **Step 3: Write `main.js`**

```javascript
const { app } = require("electron");

// Headless background agent — no UI window
app.whenReady().then(() => {
  console.log("Nexus agent started (headless)");
});

app.on("window-all-closed", () => {
  // Headless: keep alive even without windows
});
```

- [ ] **Step 4: Add start script to `package.json`**

Add under `"scripts"`:
```json
"start": "electron ."
```

- [ ] **Step 5: Verify `npm start` launches**

```bash
cd agent
npm start
```

Expected: process starts, logs "Nexus agent started (headless)", no crash.

- [ ] **Step 6: Commit**

```bash
git add agent/
git commit -m "chore: Electron agent scaffold with ws and node-machine-id"
```

---

### Task 7: Update `docs/todo.md`

**Files:**
- Modify: `docs/todo.md`

**Interfaces:**
- Consumes: All prior tasks complete
- Produces: Phase 0 marked complete;

- [ ] **Step 1: In `docs/todo.md`, update the Progress Overview table and all Phase 0 checkboxes to checked**

Change:
```markdown
| 0     | Project Setup | ☐ Not Started |
```
to:
```markdown
| 0     | Project Setup | ✅ Complete |
```

And change all Phase 0 `[ ]` to `[x]`.

- [ ] **Step 2: Commit**

```bash
git add docs/todo.md
git commit -m "docs: mark Phase 0 as complete"