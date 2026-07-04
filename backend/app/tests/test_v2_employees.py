"""Tests for v2 employee endpoints."""
import pytest
from app.core.security import hash_pin


class TestEmployeeEndpoints:
    """CRUD and auth for Employees."""

    def test_create_employee(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/employees", json={
            "name": "Bob",
            "employee_id": "EMP001",
            "pin": "123456",
            "role": "cashier",
            "hourly_rate": 15.0,
        }, headers=headers)
        assert r.status_code == 201
        data = r.json()
        assert data["name"] == "Bob"
        assert data["employee_id"] == "EMP001"
        assert data["role"] == "cashier"
        assert "hourly_rate" in data

    def test_list_employees(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        # Create one
        client.post("/api/employees", json={
            "name": "Alice Emp",
            "employee_id": "EMP002",
            "pin": "654321",
        }, headers=headers)
        r = client.get("/api/employees", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) >= 1

    def test_get_employee(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/employees", json={
            "name": "Charlie",
            "employee_id": "EMP003",
            "pin": "000000",
        }, headers=headers)
        emp_id = r.json()["id"]
        r = client.get(f"/api/employees/{emp_id}", headers=headers)
        assert r.status_code == 200
        assert r.json()["name"] == "Charlie"

    def test_employee_login(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        client.post("/api/employees", json={
            "name": "LoginTest",
            "employee_id": "EMP004",
            "pin": "mypin123",
        }, headers=headers)
        r = client.post("/api/employees/login", json={
            "employee_id": "EMP004",
            "pin": "mypin123",
        })
        assert r.status_code == 200
        data = r.json()
        assert "token" in data
        assert data["role"] == "employee"

    def test_employee_login_wrong_pin(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        client.post("/api/employees", json={
            "name": "LoginTest2",
            "employee_id": "EMP005",
            "pin": "mypin123",
        }, headers=headers)
        r = client.post("/api/employees/login", json={
            "employee_id": "EMP005",
            "pin": "wrongpin",
        })
        assert r.status_code == 401

    def test_duplicate_employee_id(self, seeded_client, admin_token):
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        client.post("/api/employees", json={
            "name": "Dup",
            "employee_id": "EMP006",
            "pin": "123",
        }, headers=headers)
        r = client.post("/api/employees", json={
            "name": "Dup2",
            "employee_id": "EMP006",
            "pin": "456",
        }, headers=headers)
        assert r.status_code == 400
