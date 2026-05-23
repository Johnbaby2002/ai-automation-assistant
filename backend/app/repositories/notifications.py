from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Notification, NotificationChannel, NotificationStatus


class NotificationRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def create(
        self,
        user_id,
        job_match_id,
        channel: NotificationChannel,
        payload: dict[str, Any],
    ) -> Notification:
        notification = Notification(
            user_id=user_id,
            job_match_id=job_match_id,
            channel=channel,
            payload=payload,
            status=NotificationStatus.pending,
        )
        self.session.add(notification)
        await self.session.flush()
        return notification

    async def mark_sent(self, notification: Notification) -> None:
        notification.status = NotificationStatus.sent
        notification.sent_at = datetime.now(timezone.utc)
        await self.session.flush()

    async def mark_failed(self, notification: Notification, error: str) -> None:
        notification.status = NotificationStatus.failed
        notification.error = error
        await self.session.flush()
