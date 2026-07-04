"""FastAPI main application for Nexus."""
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.db.base import Base
from app.db.session import engine
from app.ws.connection_manager import manager
from app.ws.ticker import run_ticker
from app.routers import auth, customers, seats, sessions, reports
from app.routers.employees import router as employees_router
from app.routers.shifts import router as shifts_router
from app.routers.seat_categories import router as seat_categories_router
from app.routers.fnb_order import router as fnb_order_router
from app.routers.pricing_override import router as pricing_override_router
from app.core.settings import settings
from app.core.agent_auth import verify_agent_token, AgentTokenError
from app.core.logging_config import setup_logging

# Configure structured logging (console + rotating file)
setup_logging()


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan context manager — handles startup and shutdown."""
    manager.set_event_loop(asyncio.get_event_loop())
    asyncio.create_task(run_ticker())
    yield


app = FastAPI(title="Nexus API", version="0.1.0", lifespan=lifespan)

# DEV ONLY: auto-create tables. In production run `alembic upgrade head`.
if settings.DEBUG:
    Base.metadata.create_all(bind=engine)

# CORS middleware (origins from settings)
allow_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",")]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routes — all REST endpoints under /api
app.include_router(auth.router, prefix="/api")
app.include_router(seats.router, prefix="/api")
app.include_router(sessions.router, prefix="/api")
app.include_router(customers.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(employees_router, prefix="/api")
app.include_router(shifts_router, prefix="/api")
app.include_router(seat_categories_router, prefix="/api")
app.include_router(fnb_order_router, prefix="/api")
app.include_router(pricing_override_router, prefix="/api")


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, type: str = Query(default="dashboard"), token: str | None = Query(default=None)):
    """Unified WebSocket endpoint for dashboard and agent connections.

    Dashboard clients connect with their user JWT token.
    Agent clients connect with their agent token and identify as type=agent.
    """
    await websocket.accept()

    if type == "agent":
        # Agent connection: validate agent token and register with seat_id
        if token is None:
            await websocket.close(code=4001, reason="Missing agent token")
            return
        try:
            seat_id = verify_agent_token(token)
        except AgentTokenError:
            await websocket.close(code=4001, reason="Invalid agent token")
            return

        conn_id = manager.connect(websocket, client_type="agent", seat_id=seat_id)
        try:
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            pass
        finally:
            manager.disconnect(conn_id)
    else:
        # Dashboard connection: simple connection for now
        conn_id = manager.connect(websocket, client_type="dashboard")
        try:
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            pass
        finally:
            manager.disconnect(conn_id)




# Serve the built frontend SPA from ../frontend/dist at root.
# StaticFiles with html=True serves index.html for any 404 inside dist,
# which gives us the SPA catch-all behaviour for /login, /dashboard, etc.
_frontend_dist = Path(__file__).parent.parent.parent / "frontend" / "dist"
if _frontend_dist.exists():
    app.mount(
        "",
        StaticFiles(directory=str(_frontend_dist), html=True),
        name="static",
    )
