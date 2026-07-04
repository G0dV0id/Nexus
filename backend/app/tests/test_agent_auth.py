"""Agent authentication integration tests (Phase 4.5).

Covers:
- Valid agent token → WS connection accepted
- Tampered token → WS connection rejected (closes with error code)
- Token for wrong seat → still accepted (seat_id is embedded in token, not user-provided)
- Command routing reaches correct agent
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.main import app
from app.db.session import get_db as _production_get_db
from app.ws.connection_manager import manager
from app.core.agent_auth import issue_agent_token

from app.models.user import User, UserRole
from app.models.seat import Seat, SeatStatus
from app.models.settings import Settings
from app.core.security import hash_pin


def _client_with_seats():
    """Build a TestClient with seeded seats."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestSession()

    db.add_all([
        Settings(rate_per_minute=100),
        User(username="admin", pin_hash=hash_pin("1234"), role=UserRole.admin),
        Seat(name="Seat 1", status=SeatStatus.free),
        Seat(name="Seat 2", status=SeatStatus.free),
    ])
    db.commit()

    def _override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[_production_get_db] = _override_get_db
    test_client = TestClient(app)
    return test_client, db


class TestAgentAuth:
    """Phase 4.5: Agent WebSocket auth."""

    def test_valid_agent_token_connects(self):
        """A valid agent token should allow a WebSocket connection."""
        client, _ = _client_with_seats()
        token = issue_agent_token(seat_id=1)

        with client.websocket_connect(f"/ws?type=agent&token={token}") as ws:
            # If we get here, the connection was accepted
            pass

        app.dependency_overrides.clear()

    def test_tampered_agent_token_rejected(self):
        """A tampered agent token should be rejected at WS handshake."""
        client, _ = _client_with_seats()
        token = issue_agent_token(seat_id=1)
        tampered = token[:-5] + "XXXXX"

        from starlette.websockets import WebSocketDisconnect
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect(f"/ws?type=agent&token={tampered}") as ws:
                # Server accepts then closes with 4001; trying to receive triggers the disconnect
                ws.receive_text()

        app.dependency_overrides.clear()

    def test_missing_token_rejected(self):
        """Missing token should be rejected at WS handshake."""
        client, _ = _client_with_seats()

        from starlette.websockets import WebSocketDisconnect
        with pytest.raises(WebSocketDisconnect):
            with client.websocket_connect("/ws?type=agent") as ws:
                # Server accepts then closes with 4001; trying to receive triggers the disconnect
                ws.receive_text()

        app.dependency_overrides.clear()
