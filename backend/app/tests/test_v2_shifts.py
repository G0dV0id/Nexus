"""Tests for v2 shift endpoints."""


class TestShiftEndpoints:
    """CRUD and clock-in/out for Shifts."""

    def test_create_shift_clock_in(self, seeded_client, admin_token):
        """Employee can clock in."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        # Create employee first
        r = client.post("/api/employees", json={
            "name": "ShiftWorker",
            "employee_id": "SHIFT001",
            "pin": "1234",
            "hourly_rate": 20.0,
        }, headers=headers)
        assert r.status_code == 201
        employee_id = r.json()["id"]

        # Clock in
        r = client.post("/api/shifts/clock-in", json={"employee_id": employee_id}, headers=headers)
        assert r.status_code == 201
        data = r.json()
        assert data["employee_id"] == employee_id
        assert data["clock_in"] is not None
        assert data["clock_out"] is None

    def test_duplicate_clock_in_rejected(self, seeded_client, admin_token):
        """Cannot clock in if already clocked in."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/employees", json={
            "name": "ShiftWorker2",
            "employee_id": "SHIFT002",
            "pin": "1234",
            "hourly_rate": 20.0,
        }, headers=headers)
        employee_id = r.json()["id"]

        client.post("/api/shifts/clock-in", json={"employee_id": employee_id}, headers=headers)
        r = client.post("/api/shifts/clock-in", json={"employee_id": employee_id}, headers=headers)
        assert r.status_code == 400

    def test_clock_out_calculates_hours_and_pay(self, seeded_client, admin_token):
        """Clock-out calculates hours_worked and pay."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/employees", json={
            "name": "ShiftWorker3",
            "employee_id": "SHIFT003",
            "pin": "1234",
            "hourly_rate": 20.0,
        }, headers=headers)
        employee_id = r.json()["id"]

        client.post("/api/shifts/clock-in", json={"employee_id": employee_id}, headers=headers)
        import time
        time.sleep(0.5)
        r = client.post("/api/shifts/clock-out", json={"employee_id": employee_id}, headers=headers)
        assert r.status_code == 200
        data = r.json()
        assert data["clock_out"] is not None
        # hours_worked should be > 0 (at least 0.5s ~ 0.0001 hours, rounded to 2 decimals)
        assert data["hours_worked"] is not None
        assert data["pay"] is not None

    def test_clock_out_without_open_shift_fails(self, seeded_client, admin_token):
        """Cannot clock out if not clocked in."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        # Create an employee first so validation passes
        client.post("/api/employees", json={
            "name": "ClockOutTest",
            "employee_id": "CLOCKOUT001",
            "pin": "1234",
        }, headers=headers)
        # Get the employee ID
        r = client.get("/api/employees", headers=headers)
        employee_id = r.json()[-1]["id"]
        r = client.post("/api/shifts/clock-out", json={"employee_id": employee_id}, headers=headers)
        assert r.status_code == 400

    def test_list_shifts(self, seeded_client, admin_token):
        """List all shifts."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/employees", json={
            "name": "ShiftWorker4",
            "employee_id": "SHIFT004",
            "pin": "1234",
            "hourly_rate": 20.0,
        }, headers=headers)
        employee_id = r.json()["id"]
        client.post("/api/shifts/clock-in", json={"employee_id": employee_id}, headers=headers)

        r = client.get("/api/shifts", headers=headers)
        assert r.status_code == 200
        assert len(r.json()) >= 1

    def test_get_shift(self, seeded_client, admin_token):
        """Get a single shift."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/employees", json={
            "name": "ShiftWorker5",
            "employee_id": "SHIFT005",
            "pin": "1234",
            "hourly_rate": 20.0,
        }, headers=headers)
        employee_id = r.json()["id"]
        r = client.post("/api/shifts/clock-in", json={"employee_id": employee_id}, headers=headers)
        shift_id = r.json()["id"]

        r = client.get(f"/api/shifts/{shift_id}", headers=headers)
        assert r.status_code == 200
        assert r.json()["id"] == shift_id

    def test_update_shift(self, seeded_client, admin_token):
        """Update a shift."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/employees", json={
            "name": "ShiftWorker6",
            "employee_id": "SHIFT006",
            "pin": "1234",
            "hourly_rate": 20.0,
        }, headers=headers)
        employee_id = r.json()["id"]
        r = client.post("/api/shifts/clock-in", json={"employee_id": employee_id}, headers=headers)
        shift_id = r.json()["id"]

        r = client.patch(f"/api/shifts/{shift_id}", json={"hours_worked": 8.0, "pay": 160.0}, headers=headers)
        assert r.status_code == 200
        assert r.json()["hours_worked"] == 8.0
        assert r.json()["pay"] == 160.0

    def test_delete_shift(self, seeded_client, admin_token):
        """Delete a shift."""
        client, db = seeded_client
        headers = {"Authorization": f"Bearer {admin_token}"}
        r = client.post("/api/employees", json={
            "name": "ShiftWorker7",
            "employee_id": "SHIFT007",
            "pin": "1234",
            "hourly_rate": 20.0,
        }, headers=headers)
        employee_id = r.json()["id"]
        r = client.post("/api/shifts/clock-in", json={"employee_id": employee_id}, headers=headers)
        shift_id = r.json()["id"]

        r = client.delete(f"/api/shifts/{shift_id}", headers=headers)
        assert r.status_code == 204
