"""Pydantic schemas for auth endpoints."""
from pydantic import BaseModel


class LoginRequest(BaseModel):
    username: str
    pin: str


class LoginResponse(BaseModel):
    token: str
    role: str
