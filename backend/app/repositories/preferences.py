from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Preference


class PreferenceRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_for_user(self, user_id: uuid.UUID) -> Preference | None:
        result = await self.session.execute(select(Preference).where(Preference.user_id == user_id))
        return result.scalar_one_or_none()

    async def upsert_for_user(self, user_id: uuid.UUID, values: dict[str, Any]) -> Preference:
        preference = await self.get_for_user(user_id)
        if preference is None:
            preference = Preference(user_id=user_id, **values)
            self.session.add(preference)
        else:
            for key, value in values.items():
                setattr(preference, key, value)
        await self.session.flush()
        return preference
