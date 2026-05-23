from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.api.schemas import SavedSearchCreate, SavedSearchRead
from app.db.session import get_session
from app.models import SavedSearch, User
from app.repositories.saved_searches import SavedSearchRepository

router = APIRouter()


@router.post("", response_model=SavedSearchRead, status_code=201)
async def create_saved_search(
    payload: SavedSearchCreate,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> SavedSearch:
    saved = await SavedSearchRepository(session).create(user.id, payload.model_dump())
    await session.commit()
    return saved


@router.get("", response_model=list[SavedSearchRead])
async def list_saved_searches(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> list[SavedSearch]:
    return list(await SavedSearchRepository(session).list_for_user(user.id))
