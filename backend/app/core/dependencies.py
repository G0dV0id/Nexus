"""FastAPI dependencies — DB, auth, and role-based route protection."""
from typing import Annotated

from fastapi import Depends, HTTPException, status as http_status
from fastapi.security import OAuth2PasswordBearer

from app.core.security import decode_token
from app.models.user import UserRole

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]) -> dict:
    try:
        payload = decode_token(token)
    except Exception:
        raise HTTPException(
            status_code=http_status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return payload


def require_role(role: UserRole):
    """Return a callable dependency that checks the user's role."""
    def checker(current_user: dict = Depends(get_current_user)) -> dict:
        if current_user.get("role") not in (role.value, "admin"):
            raise HTTPException(
                status_code=http_status.HTTP_403_FORBIDDEN,
                detail="Insufficient privileges",
            )
        return current_user
    return checker
