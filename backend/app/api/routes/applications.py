from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.api.schemas import ApplicationCreate, ApplicationRead
from app.db.session import get_session
from app.models import Application, User
from app.repositories.applications import ApplicationRepository

router = APIRouter()


@router.post("", response_model=ApplicationRead, status_code=201)
async def upsert_application(
    payload: ApplicationCreate,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> Application:
    application = await ApplicationRepository(session).upsert(user.id, payload.model_dump())
    await session.commit()
    await session.refresh(application, ["job"])
    return application


@router.get("", response_model=list[ApplicationRead])
async def list_applications(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> list[Application]:
    return await ApplicationRepository(session).list_for_user(user.id)
