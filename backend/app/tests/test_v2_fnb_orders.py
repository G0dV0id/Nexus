"""Tests for v2 F&B order endpoints."""


class TestFnbOrderEndpoints:
    """F&B order CRUD."""

    def test_create_fnb_order(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/fnb-orders", json={
            "customer_id": 1,
            "seat_id": 1,
            "items": [
                {"name": "Cola", "quantity": 2, "unit_price": 1.50},
                {"name": "Pizza", "quantity": 1, "unit_price": 5.00},
            ],
            "payment_mode": "cash",
        }, headers=headers)
        assert r.status_code == 201
        data = r.json()
        assert data["customer_id"] == 1
        assert data["total"] == 8.00
        assert data["status"] == "completed"

    def test_list_fnb_orders(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        client.post("/api/fnb-orders", json={
            "customer_id": 1,
            "items": [{"name": "Cola", "quantity": 1, "unit_price": 1.50}],
        }, headers=headers)
        r = client.get("/api/fnb-orders", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) == 1

    def test_get_fnb_order(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/fnb-orders", json={
            "customer_id": 1,
            "items": [{"name": "Burger", "quantity": 1, "unit_price": 3.00}],
        }, headers=headers)
        order_id = r.json()["id"]
        r = client.get(f"/api/fnb-orders/{order_id}", headers=headers)
        assert r.status_code == 200
        assert r.json()["total"] == 3.00

    def test_update_fnb_order(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/fnb-orders", json={
            "customer_id": 1,
            "items": [{"name": "Burger", "quantity": 1, "unit_price": 3.00}],
        }, headers=headers)
        order_id = r.json()["id"]
        r = client.patch(f"/api/fnb-orders/{order_id}", json={
            "items": [{"name": "Burger", "quantity": 2, "unit_price": 3.00}],
            "status": "pending",
        }, headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert data["total"] == 6.00
        assert data["status"] == "pending"

    def test_delete_fnb_order(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/fnb-orders", json={
            "customer_id": 1,
            "items": [{"name": "Cola", "quantity": 1, "unit_price": 1.00}],
        }, headers=headers)
        order_id = r.json()["id"]
        r = client.delete(f"/api/fnb-orders/{order_id}", headers=headers)
        assert r.status_code == 204

        r = client.get(f"/api/fnb-orders/{order_id}", headers=headers)
        assert r.status_code == 404

    def test_total_orders_incremented(self, seeded_client, admin_token):
        from app.models.customer import Customer
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        before = db.query(Customer).filter(Customer.id == 1).first().total_orders
        client.post("/api/fnb-orders", json={
            "customer_id": 1,
            "items": [{"name": "Water", "quantity": 1, "unit_price": 0.50}],
        }, headers=headers)
        after = db.query(Customer).filter(Customer.id == 1).first().total_orders
        assert after == before + 1
