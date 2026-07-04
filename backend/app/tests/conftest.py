"""Shared fixtures for Nexus test suite."""
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.db.base import Base
from app.main import app
from app.db.session import get_db as _production_get_db
from app.core.security import hash_pin

from app.models.user import User, UserRole
from app.models.seat import Seat, SeatStatus
from app.models.customer import Customer
from app.models.settings import Settings


@pytest.fixture(scope="function")
def test_db():
    """Yield a fresh SQLAlchemy Session backed by an in-memory SQLite DB."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestSession()
    yield db
    db.close()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(test_db):
    """Yield a FastAPI TestClient with the in-memory DB injected into get_db."""
    def _override_get_db():
        try:
            yield test_db
        finally:
            pass

    app.dependency_overrides[_production_get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def seeded_client(client, test_db):
    """Client + seeded data (admin, cashier, seat, customer, settings).
    Returns (client, test_db) for convenience."""
    # Seed fixtures shared across session tests
    test_db.add_all([
        User(username="admin", pin_hash=hash_pin("1234"), role=UserRole.admin),
        User(username="cashier", pin_hash=hash_pin("4321"), role=UserRole.cashier),
        Seat(name="Test Seat", status=SeatStatus.free),
        Customer(name="Alice", phone="555-0100"),
        Settings(rate_per_minute=100),
    ])
    test_db.commit()
    return client, test_db


@pytest.fixture
def admin_token(seeded_client):
    """Mint a valid admin JWT for the seeded client."""
    c, _ = seeded_client
    resp = c.post("/api/auth/login", json={"username": "admin", "pin": "1234"})
    assert resp.status_code == 200
    return resp.json()["token"]


@pytest.fixture
def cashier_token(seeded_client):
    """Mint a valid cashier JWT for the seeded client."""
    c, _ = seeded_client
    resp = c.post("/api/auth/login", json={"username": "cashier", "pin": "4321"})
    assert resp.status_code == 200
    return resp.json()["token"]
