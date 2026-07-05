"""Background ticker task for Nexus.

Broadcasts elapsed-session-time updates every second over WebSocket.
"""
import asyncio
from datetime import datetime, timezone

from app.db.session import SessionLocal
from app.models.session import Session as SessionModel, SessionStatus
from app.ws.connection_manager import manager


async def run_ticker():
    while True:
        await sleep_and_tick()


async def sleep_and_tick():
    await asyncio.sleep(1.0)
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        sessions = (
            db.query(SessionModel)
            .filter(SessionModel.status.in_([SessionStatus.active, SessionStatus.paused]))
            .all()
        )
        for session in sessions:
            # SQLite stores naive datetimes; handle tz mismatch
            start_time = session.start_time
            if start_time.tzinfo is None:
                start_time = start_time.replace(tzinfo=timezone.utc)
            elapsed = int((now - start_time).total_seconds()) - session.paused_seconds_total
            await manager.broadcast({
                "type": "tick",
                "session_id": session.id,
                "seat_id": session.seat_id,
                "elapsed_seconds": max(0, int(elapsed)),
            })
    finally:
        db.close()
