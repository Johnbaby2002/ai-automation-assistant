from __future__ import annotations

import smtplib
from email.message import EmailMessage

from app.core.config import settings


class EmailNotifier:
    async def send(self, to_email: str, subject: str, body: str) -> None:
        if not all([settings.smtp_host, settings.smtp_username, settings.smtp_password, settings.email_from]):
            raise RuntimeError("SMTP settings are not configured")
        message = EmailMessage()
        message["From"] = settings.email_from
        message["To"] = to_email
        message["Subject"] = subject
        message.set_content(body)
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as smtp:
            smtp.starttls()
            smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
