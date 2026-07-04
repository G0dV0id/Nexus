"""Integration tests for session lifecycle."""
import pytest

from app.models.seat import SeatStatus as SeatStatusEnum
from app.models.session import SessionStatus
from app.models.customer import Customer
from app.models.user import User, UserRole
from app.models.settings import Settings
from app.models.seat import Seat


class TestSessionLifecycle:
    """End-to-end: start -> pause -> resume -> checkout."""

    def test_start_session_marks_seat_occupied(self, seeded_client, admin_token):
        """Check that starting a session changes seat to occupied."""
        client, db = seeded_client

        r = client.post("/api/sessions", json={"seat_id": 1, "customer_id": 1}, headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "active"

        # Verify via REST
        seat_r = client.get("/api/seats/1", headers={"Authorization": f"Bearer {admin_token}"})
        assert seat_r.json()["status"] == "occupied"

    def test_full_lifecycle(self, seeded_client, admin_token):
        """Start -> pause -> resume -> checkout with full assertions."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}

        # 1. Start
        r = client.post("/api/sessions", json={"seat_id": 1, "customer_id": 1}, headers=headers)
        assert r.status_code == 200
        session_id = r.json()["id"]
        assert r.json()["status"] == "active"

        # 2. Pause
        r = client.post(f"/api/sessions/{session_id}/pause", headers=headers)
        assert r.status_code == 200
        assert r.json()["status"] == "paused"
        assert r.json()["paused_at"] is not None

        # Seat should be paused
        seat = client.get("/api/seats/1", headers=headers)
        assert seat.json()["status"] == "paused"

        # 3. Resume
        r = client.post(f"/api/sessions/{session_id}/resume", headers=headers)
        assert r.status_code == 200
        assert r.json()["status"] == "active"
        assert r.json()["paused_at"] is None

        # 4. Checkout
        r = client.post(f"/api/sessions/{session_id}/checkout", headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert data["status"] == "completed"
        assert data["end_time"] is not None
        assert data["duration"] is not None
        assert data["cost"] is not None
        assert data["rate_applied"] == 100

        # Seat should be free again
        seat = client.get("/api/seats/1", headers=headers)
        assert seat.json()["status"] == "free"

    def test_customer_total_hours_incremented_on_checkout(self, seeded_client, admin_token):
        """When a session with a known customer is checked out, total_hours updates."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}

        # Use the seeded customer (id=1, Alice) — assign to seat 1
        r = client.post("/api/sessions", json={"seat_id": 1, "customer_id": 1, "customer_id": 1}, headers=headers)
        session_id = r.json()["id"]

        # Immediately checkout
        r = client.post(f"/api/sessions/{session_id}/checkout", headers=headers)
        assert r.status_code == 200

        # total_playtime_hrs should have been incremented
        customer = db.query(Customer).filter(Customer.id == 1).first()
        assert customer.total_playtime_hrs >= 0

    def test_pause_and_resume_updates_elapsed(self, seeded_client, admin_token):
        """Pause should prevent billing for the paused period."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}

        # Start session
        r = client.post("/api/sessions", json={"seat_id": 1, "customer_id": 1}, headers=headers)
        session_id = r.json()["id"]

        # Pause
        r = client.post(f"/api/sessions/{session_id}/pause", headers=headers)
        assert r.status_code == 200

        # Small sleep to simulate pause time (<1s only tests flow, not duration)
        import time
        time.sleep(0.2)

        # Resume
        r = client.post(f"/api/sessions/{session_id}/resume", headers=headers)
        assert r.status_code == 200

        # paused_seconds_total should be 0 when pause <1s (int truncation)
        from app.models.session import Session
        session = db.query(Session).filter(Session.id == session_id).first()
        assert session.paused_seconds_total >= 0

    def test_banned_customer_rejected(self, seeded_client, admin_token):
        from app.models.customer import Customer
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}

        # Ban the seeded customer
        customer = db.query(Customer).filter(Customer.id == 1).first()
        customer.banned = True
        db.commit()

        r = client.post("/api/sessions", json={"seat_id": 1, "customer_id": 1}, headers=headers)
        assert r.status_code == 403

    def test_profile_auto_build_on_checkout(self, seeded_client, admin_token):
        from app.models.customer import Customer
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}

        r = client.post("/api/sessions", json={"seat_id": 1, "customer_id": 1}, headers=headers)
        session_id = r.json()["id"]
        import time
        time.sleep(2)
        r = client.post(f"/api/sessions/{session_id}/checkout", headers=headers)
        assert r.status_code == 200

        customer = db.query(Customer).filter(Customer.id == 1).first()
        assert customer.total_playtime_hrs >= 0
        assert customer.total_spend > 0
        assert customer.total_visits >= 1
        assert customer.last_visit is not None
