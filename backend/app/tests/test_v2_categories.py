"""Tests for v2 seat category endpoints."""


class TestSeatCategoryEndpoints:
    """CRUD for seat categories."""

    def test_create_seat_category(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/seat-categories", json={
            "name": "VR Station",
            "description": "Premium VR Gaming",
        }, headers=headers)
        assert r.status_code == 201
        data = r.json()
        assert data["name"] == "VR Station"
        assert data["description"] == "Premium VR Gaming"

    def test_list_seat_categories(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        client.post("/api/seat-categories", json={"name": "PC", "description": "Gaming PC"}, headers=headers)
        client.post("/api/seat-categories", json={"name": "Console", "description": "PS5/Xbox"}, headers=headers)
        r = client.get("/api/seat-categories", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) == 2

    def test_get_seat_category(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/seat-categories", json={"name": "Racing", "description": "Racing Sim"}, headers=headers)
        cat_id = r.json()["id"]
        r = client.get(f"/api/seat-categories/{cat_id}", headers=headers)
        assert r.status_code == 200
        assert r.json()["name"] == "Racing"

    def test_update_seat_category(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/seat-categories", json={"name": "VR", "description": "VR Station"}, headers=headers)
        cat_id = r.json()["id"]

        r = client.patch(f"/api/seat-categories/{cat_id}", json={
            "name": "Premium VR",
            "base_rate": 1000,
            "rate_multiplier": 1.5,
        }, headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert data["name"] == "Premium VR"
        assert data["base_rate"] == 1000
        assert data["rate_multiplier"] == 1.5

    def test_delete_seat_category(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/seat-categories", json={"name": "DeleteMe", "description": "Temp"}, headers=headers)
        cat_id = r.json()["id"]

        r = client.delete(f"/api/seat-categories/{cat_id}", headers=headers)
        assert r.status_code == 204

        r = client.get(f"/api/seat-categories/{cat_id}", headers=headers)
        assert r.status_code == 404
