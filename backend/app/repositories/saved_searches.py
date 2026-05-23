from __future__ import annotations

import uuid
from collections.abc import Sequence
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import SavedSearch


class SavedSearchRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, user_id: uuid.UUID, values: dict[str, Any]) -> SavedSearch:
        saved_search = SavedSearch(user_id=user_id, **values)
        self.session.add(saved_search)
        await self.session.flush()
        return saved_search

    async def list_for_user(self, user_id: uuid.UUID) -> Sequence[SavedSearch]:
        result = await self.session.execute(
            select(SavedSearch).where(SavedSearch.user_id == user_id).order_by(SavedSearch.created_at.desc())
        )
        return result.scalars().all()
