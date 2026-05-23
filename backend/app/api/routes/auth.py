from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import LoginRequest, Token, UserCreate
from app.db.session import get_session
from app.services.auth import AuthService

router = APIRouter()


@router.post("/register", response_model=Token, status_code=201)
async def register(payload: UserCreate, session: AsyncSession = Depends(get_session)) -> Token:
    token = await AuthService(session).register(payload.email, payload.password, payload.full_name)
    return Token(access_token=token)


@router.post("/login", response_model=Token)
async def login(payload: LoginRequest, session: AsyncSession = Depends(get_session)) -> Token:
    token = await AuthService(session).login(payload.email, payload.password)
    return Token(access_token=token)
