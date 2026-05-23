from __future__ import annotations

import asyncio
import email
import hashlib
import imaplib
import re
from dataclasses import dataclass
from email.header import decode_header, make_header
from email.message import Message
from html import unescape
from urllib.parse import parse_qs, unquote, urlparse

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode
from app.core.config import settings


@dataclass(slots=True)
class ParsedAlertEmail:
    message_id: str
    subject: str
    sender: str
    body: str
    links: list[str]


class EmailAlertCollector(JobCollector):
    source_name = "email_alert"

    async def collect(self) -> list[NormalizedJob]:
        return await asyncio.to_thread(self._collect_sync)

    def _collect_sync(self) -> list[NormalizedJob]:
        if not all(
            [
                settings.email_alert_imap_host,
                settings.email_alert_imap_username,
                settings.email_alert_imap_password,
            ]
        ):
            return []

        with imaplib.IMAP4_SSL(settings.email_alert_imap_host, settings.email_alert_imap_port) as imap:
            imap.login(settings.email_alert_imap_username, settings.email_alert_imap_password)
            imap.select(settings.email_alert_imap_folder, readonly=True)
            status, data = imap.search(None, "ALL")
            if status != "OK" or not data or not data[0]:
                return []

            message_ids = data[0].split()[-settings.email_alert_max_messages :]
            jobs: list[NormalizedJob] = []
            for message_number in reversed(message_ids):
                status, fetched = imap.fetch(message_number, "(RFC822)")
                if status != "OK" or not fetched:
                    continue
                raw = next((item[1] for item in fetched if isinstance(item, tuple)), None)
                if not raw:
                    continue
                parsed = self._parse_message(raw)
                if not self._is_job_alert(parsed):
                    continue
                jobs.extend(self._to_jobs(parsed))
            return jobs

    def _parse_message(self, raw: bytes) -> ParsedAlertEmail:
        message = email.message_from_bytes(raw)
        subject = self._decode_header(message.get("Subject", "Job alert"))
        sender = self._decode_header(message.get("From", "Email alert"))
        message_id = message.get("Message-ID") or hashlib.sha256(raw).hexdigest()
        body = self._message_body(message)
        links = self._extract_links(body)
        return ParsedAlertEmail(message_id=message_id, subject=subject, sender=sender, body=body, links=links)

    def _decode_header(self, value: str) -> str:
        return str(make_header(decode_header(value))).strip()

    def _message_body(self, message: Message) -> str:
        if message.is_multipart():
            html_parts: list[str] = []
            text_parts: list[str] = []
            for part in message.walk():
                content_type = part.get_content_type()
                if content_type not in {"text/plain", "text/html"}:
                    continue
                payload = part.get_payload(decode=True)
                if not payload:
                    continue
                charset = part.get_content_charset() or "utf-8"
                decoded = payload.decode(charset, errors="ignore")
                if content_type == "text/html":
                    html_parts.append(decoded)
                else:
                    text_parts.append(decoded)
            return "\n".join(text_parts) or clean_html("\n".join(html_parts))

        payload = message.get_payload(decode=True)
        if not payload:
            return ""
        charset = message.get_content_charset() or "utf-8"
        decoded = payload.decode(charset, errors="ignore")
        return clean_html(decoded) if message.get_content_type() == "text/html" else decoded

    def _extract_links(self, body: str) -> list[str]:
        candidates = re.findall(r"https?://[^\s\"'<>]+", body)
        links: list[str] = []
        for candidate in candidates:
            cleaned = unescape(candidate).rstrip(").,;]")
            resolved = self._unwrap_tracking_url(cleaned)
            if self._is_allowed_link(resolved) and resolved not in links:
                links.append(resolved)
        return links

    def _unwrap_tracking_url(self, url: str) -> str:
        parsed = urlparse(url)
        params = parse_qs(parsed.query)
        for key in ("url", "u", "target", "redirect", "q"):
            if key in params and params[key]:
                nested = unquote(params[key][0])
                if nested.startswith("http"):
                    return nested
        return url

    def _is_allowed_link(self, url: str) -> bool:
        lowered = url.lower()
        blocked = ("unsubscribe", "privacy", "terms", "preferences", "email-settings")
        return any(domain in lowered for domain in settings.email_alert_link_domains) and not any(
            word in lowered for word in blocked
        )

    def _is_job_alert(self, parsed: ParsedAlertEmail) -> bool:
        haystack = f"{parsed.sender} {parsed.subject}".lower()
        sender_match = any(keyword.lower() in haystack for keyword in settings.email_alert_sender_keywords)
        subject_match = any(keyword.lower() in haystack for keyword in settings.email_alert_subject_keywords)
        return sender_match and subject_match and bool(parsed.links)

    def _to_jobs(self, parsed: ParsedAlertEmail) -> list[NormalizedJob]:
        if not parsed.links:
            return []
        title = self._clean_subject(parsed.subject)
        company = self._sender_company(parsed.sender)
        description = f"{parsed.subject}\n\n{parsed.body[:6000]}"
        location = self._detect_location(description)
        jobs: list[NormalizedJob] = []
        for index, apply_url in enumerate(parsed.links[:10], start=1):
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=f"{parsed.message_id}:{index}",
                    title=f"{title} #{index}" if len(parsed.links) > 1 else title,
                    company=company,
                    location=location,
                    description=description,
                    apply_url=apply_url,
                    job_url=apply_url,
                    work_mode=detect_work_mode(description),
                    raw_payload={
                        "subject": parsed.subject,
                        "sender": parsed.sender,
                        "message_id": parsed.message_id,
                        "links": parsed.links[:10],
                    },
                )
            )
        return jobs

    def _clean_subject(self, subject: str) -> str:
        cleaned = re.sub(r"(?i)\b(job alert|jobs?|stellenangebote?|stellenanzeige|new|neu|recommended)\b", " ", subject)
        cleaned = re.sub(r"\s+", " ", cleaned).strip(" :-|")
        return cleaned[:180] or subject[:180] or "Job alert"

    def _sender_company(self, sender: str) -> str:
        lowered = sender.lower()
        if "linkedin" in lowered:
            return "LinkedIn alert"
        if "indeed" in lowered:
            return "Indeed alert"
        if "stepstone" in lowered:
            return "StepStone alert"
        if "xing" in lowered:
            return "XING alert"
        return "Email alert"

    def _detect_location(self, text: str) -> str | None:
        lowered = text.lower()
        for location in ("München", "Munich", "Nürnberg", "Nuremberg", "Erlangen", "Augsburg", "Regensburg", "Bavaria", "Bayern"):
            if location.lower() in lowered:
                return location
        return None
