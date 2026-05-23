from __future__ import annotations

import uuid
from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Resume


class ResumeRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(self, resume: Resume) -> Resume:
        self.session.add(resume)
        await self.session.flush()
        return resume

    async def list_for_user(self, user_id: uuid.UUID) -> Sequence[Resume]:
        result = await self.session.execute(
            select(Resume).where(Resume.user_id == user_id).order_by(Resume.created_at.desc())
        )
        return result.scalars().all()

    async def primary_for_user(self, user_id: uuid.UUID) -> Resume | None:
        result = await self.session.execute(
            select(Resume)
            .where(Resume.user_id == user_id, Resume.is_primary.is_(True))
            .order_by(Resume.created_at.desc())
            .limit(1)
        )
        return result.scalar_one_or_none()
