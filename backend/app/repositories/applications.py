from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Application, ApplicationStatus


class ApplicationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def upsert(self, user_id: uuid.UUID, values: dict[str, Any]) -> Application:
        result = await self.session.execute(
            select(Application).where(
                Application.user_id == user_id,
                Application.job_id == values["job_id"],
            )
        )
        application = result.scalar_one_or_none()
        if application is None:
            application = Application(user_id=user_id, **values)
            self.session.add(application)
        else:
            for key, value in values.items():
                setattr(application, key, value)
        if application.status == ApplicationStatus.applied and application.applied_at is None:
            application.applied_at = datetime.now(timezone.utc)
        await self.session.flush()
        return application

    async def list_for_user(self, user_id: uuid.UUID) -> list[Application]:
        result = await self.session.execute(
            select(Application)
            .where(Application.user_id == user_id)
            .options(selectinload(Application.job))
            .order_by(Application.updated_at.desc())
        )
        return list(result.scalars().all())

    async def counts_by_status(self, user_id: uuid.UUID) -> dict[str, int]:
        result = await self.session.execute(
            select(Application.status, func.count()).where(Application.user_id == user_id).group_by(Application.status)
        )
        return {status.value: int(count) for status, count in result.all()}
