"""Unit tests for auth and role enforcement."""
import pytest
import time
from jose import jwt as jose_jwt

from app.core.security import (
    hash_pin,
    verify_pin,
    create_access_token,
    decode_token,
    SECRET_KEY,
    ALGORITHM,
)


class TestPinHashing:
    """Verify bcrypt-based PIN hashing."""

    def test_hash_and_verify_roundtrip(self):
        hashed = hash_pin("1234")
        assert verify_pin("1234", hashed) is True

    def test_wrong_pin_fails(self):
        hashed = hash_pin("1234")
        assert verify_pin("wrong", hashed) is False

    def test_different_pins_produce_different_hashes(self):
        assert hash_pin("1234") != hash_pin("1234")  # bcrypt salts are random


class TestTokenEncodeDecode:
    """Verify JWT creation and validation."""

    def test_valid_token_decodes(self):
        token = create_access_token(user_id=1, role="admin")
        decoded = decode_token(token)
        assert decoded["sub"] == "1"
        assert decoded["role"] == "admin"

    def test_tampered_token_rejected(self):
        token = create_access_token(user_id=1, role="admin")
        tampered = token[:-5] + "XXXXX"  # corrupt last few chars
        with pytest.raises(Exception):
            decode_token(tampered)

    def test_expired_token_rejected(self):
        # Create a token that is *already* expired — no race-prone sleep
        now = time.time()
        payload = {
            "sub": "1",
            "role": "admin",
            "iat": now - 10,
            "exp": now - 1,  # expired 1 second ago
        }
        expired_token = jose_jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
        with pytest.raises(Exception):
            decode_token(expired_token)


class TestRoleEnforcement:
    """FastAPI role-based route guards — use seeded_client / admin_token / cashier_token."""

    def test_admin_route_with_admin_token(self, seeded_client, admin_token):
        client, _ = seeded_client
        r = client.get("/api/seats", headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200

    def test_cashier_gets_403_on_admin_route(self, seeded_client, cashier_token):
        client, _ = seeded_client
        # Creating a new seat requires admin role
        r = client.post("/api/seats", json={"name": "New Seat"}, headers={"Authorization": f"Bearer {cashier_token}"})
        assert r.status_code == 403
