"""Authentication router for Nexus — login."""
import logging
from sqlalchemy.orm import Session
from fastapi import APIRouter, HTTPException, Depends

from app.db.session import get_db
from app.models.user import User
from app.core.security import verify_pin, create_access_token
from app.schemas.auth import LoginRequest, LoginResponse

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger(__name__)


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username).first()
    if not user or not verify_pin(payload.pin, user.pin_hash):
        logger.warning("Login failed for user '%s'", payload.username)
        raise HTTPException(status_code=401, detail="Invalid username or PIN")
    token = create_access_token(user_id=user.id, role=user.role.value)
    logger.info("Login success for user '%s' (role=%s)", payload.username, user.role.value)
    return LoginResponse(token=token, role=user.role.value)
