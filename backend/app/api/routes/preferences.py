from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.api.schemas import PreferenceBase, PreferenceRead, UserRead
from app.db.session import get_session
from app.models import User
from app.repositories.preferences import PreferenceRepository

router = APIRouter()


@router.get("/me", response_model=UserRead)
async def me(user: User = Depends(current_user)) -> User:
    return user


@router.get("", response_model=PreferenceRead | None)
async def get_preferences(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> PreferenceRead | None:
    return await PreferenceRepository(session).get_for_user(user.id)


@router.put("", response_model=PreferenceRead)
async def update_preferences(
    payload: PreferenceBase,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> PreferenceRead:
    values = payload.model_dump(mode="json")
    preference = await PreferenceRepository(session).upsert_for_user(user.id, values)
    await session.commit()
    return preference
