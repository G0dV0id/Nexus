"""Tests for v2 pricing override endpoints."""
from datetime import datetime, timezone


class TestPricingOverrideEndpoints:
    """Pricing override CRUD."""

    def test_create_pricing_override(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/pricing-overrides", json={
            "seat_id": 1,
            "new_rate_per_minute": 800,
            "description": "Weekend premium rate",
            "start_time": "2026-07-05T08:00:00Z",
            "end_time": "2026-07-05T22:00:00Z",
        }, headers=headers)
        assert r.status_code == 201
        data = r.json()
        assert data["new_rate_per_minute"] == 800
        assert data["description"] == "Weekend premium rate"

    def test_list_pricing_overrides(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        client.post("/api/pricing-overrides", json={
            "seat_id": 1,
            "new_rate_per_minute": 800,
            "start_time": "2026-07-05T08:00:00Z",
        }, headers=headers)
        r = client.get("/api/pricing-overrides", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) == 1

    def test_delete_pricing_override(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/pricing-overrides", json={
            "seat_id": 1,
            "new_rate_per_minute": 800,
            "start_time": "2026-07-05T08:00:00Z",
        }, headers=headers)
        override_id = r.json()["id"]
        r = client.delete(f"/api/pricing-overrides/{override_id}", headers=headers)
        assert r.status_code == 204

    def test_update_pricing_override(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/pricing-overrides", json={
            "seat_id": 1,
            "new_rate_per_minute": 800,
            "start_time": "2026-07-05T08:00:00Z",
        }, headers=headers)
        override_id = r.json()["id"]
        r = client.patch(f"/api/pricing-overrides/{override_id}", json={
            "new_rate_per_minute": 1200,
            "description": "Updated premium",
        }, headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert data["new_rate_per_minute"] == 1200
        assert data["description"] == "Updated premium"
