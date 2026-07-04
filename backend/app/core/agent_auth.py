"""Agent authentication utilities.

Provides functions to issue and verify long-lived JWTs used by the
Electron agents running on each seat.
"""
from datetime import datetime, timezone, timedelta

from jose import jwt
from jose.exceptions import JWTError

from app.core.security import SECRET_KEY, ALGORITHM

# Agents get 1-year tokens
AGENT_TOKEN_EXPIRE_DAYS = 365


class AgentTokenError(Exception):
    """Raised when an agent token is invalid or expired."""
    pass


def issue_agent_token(seat_id: int) -> str:
    """Issue a long-lived signed JWT for a seat's agent."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(seat_id),       # seat_id in the sub claim
        "client_type": "agent",     # distinguish from dashboard users
        "iat": now,
        "exp": now + timedelta(days=AGENT_TOKEN_EXPIRE_DAYS),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def verify_agent_token(token: str) -> int:
    """Decode an agent token and return the seat_id.

    Raises AgentTokenError if the token is expired, tampered with,
    or does not contain a valid seat_id.
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError as e:
        raise AgentTokenError(f"Invalid agent token: {e}")

    if payload.get("client_type") != "agent":
        raise AgentTokenError("Token is not an agent token")

    try:
        seat_id = int(payload["sub"])
    except (KeyError, ValueError):
        raise AgentTokenError("Token missing valid seat_id")

    return seat_id


def extract_bearer_token(auth_header: str) -> str | None:
    """Strip 'Bearer ' prefix from an Authorization header value."""
    if not auth_header:
        return None
    parts = auth_header.split()
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1]
    return None
