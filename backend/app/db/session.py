from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, Session
from .base import Base
from app.core.settings import settings

# IMPORTANT: The SQLite database file MUST live on a local filesystem.
# WAL mode does not work reliably on NFS, network-mounted paths, or
# remote drives. Place the DB file on the same machine as the backend.


def _set_wal_and_timeouts(conn):
    """Configure SQLite connection with WAL mode and timeout settings."""
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout=5000;")
    conn.execute("PRAGMA synchronous=NORMAL;")


engine = create_engine(
    settings.DATABASE_URL,
    connect_args={"check_same_thread": False},
)

# Ensure WAL mode and timeouts are set on every new connection
event.listen(engine, "connect", lambda c, r: _set_wal_and_timeouts(c))

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
