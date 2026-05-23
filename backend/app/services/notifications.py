from __future__ import annotations

from datetime import datetime, timezone

from app.models import JobMatch, NotificationChannel, Preference, User
from app.notifications.email import EmailNotifier
from app.notifications.telegram import TelegramNotifier
from app.repositories.notifications import NotificationRepository


class NotificationService:
    def __init__(self, repository: NotificationRepository) -> None:
        self.repository = repository
        self.telegram = TelegramNotifier()
        self.email = EmailNotifier()

    async def notify_match(self, user: User, preference: Preference | None, match: JobMatch) -> None:
        threshold = preference.notification_threshold if preference else 75
        if match.score < threshold or match.notified_at is not None:
            return
        message = self._format_message(match)
        if preference and preference.telegram_notifications_enabled and preference.telegram_chat_id:
            notification = await self.repository.create(
                user.id,
                match.id,
                NotificationChannel.telegram,
                {"chat_id": preference.telegram_chat_id, "message": message},
            )
            try:
                await self.telegram.send(preference.telegram_chat_id, message)
                await self.repository.mark_sent(notification)
            except Exception as exc:
                await self.repository.mark_failed(notification, str(exc))
        if preference and preference.email_notifications_enabled:
            notification = await self.repository.create(
                user.id,
                match.id,
                NotificationChannel.email,
                {"email": user.email, "message": message},
            )
            try:
                await self.email.send(user.email, f"Job match: {match.job.title}", message)
                await self.repository.mark_sent(notification)
            except Exception as exc:
                await self.repository.mark_failed(notification, str(exc))
        match.notified_at = datetime.now(timezone.utc)

    def _format_message(self, match: JobMatch) -> str:
        job = match.job
        salary = ""
        if job.salary_min or job.salary_max:
            salary = f"\nSalary: {job.salary_min or '?'}-{job.salary_max or '?'} {job.currency or ''}".strip()
        return (
            f"*{job.title}* at *{job.company}*\n"
            f"Location: {job.location or 'Not listed'}\n"
            f"Match: {match.score}/100\n"
            f"{salary}\n"
            f"Why: {match.explanation}\n"
            f"Apply: {job.apply_url}"
        )
