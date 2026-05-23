from __future__ import annotations

from datetime import datetime

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode
from app.core.config import settings


class JoobleCollector(JobCollector):
    source_name = "jooble"

    def __init__(self, query: str, location: str | None = None) -> None:
        self.query = query
        self.location = location

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def collect(self) -> list[NormalizedJob]:
        if not settings.jooble_api_key:
            return []

        body = {
            "keywords": self.query,
            "location": self.location or "",
            "radius": "80",
            "page": "1",
            "ResultOnPage": 25,
            "companysearch": "false",
        }
        async with httpx.AsyncClient(timeout=25, follow_redirects=True) as client:
            response = await client.post(f"https://jooble.org/api/{settings.jooble_api_key}", json=body)
            response.raise_for_status()
            payload = response.json()

        jobs: list[NormalizedJob] = []
        for item in payload.get("jobs", []):
            title = item.get("title") or "Untitled role"
            company = item.get("company") or item.get("source") or "Unknown company"
            location = item.get("location") or self.location
            description = clean_html(item.get("snippet")) or title
            apply_url = item.get("link") or ""
            posted_at = None
            if item.get("updated"):
                try:
                    posted_at = datetime.fromisoformat(str(item["updated"]).replace("Z", "+00:00"))
                except ValueError:
                    posted_at = None
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=str(item.get("id") or apply_url or f"{company}:{title}:{location}"),
                    title=title,
                    company=company,
                    location=location,
                    description=description,
                    apply_url=apply_url,
                    job_url=apply_url,
                    work_mode=detect_work_mode(" ".join([title, location or "", description, item.get("type") or ""])),
                    posted_at=posted_at,
                    raw_payload=item,
                )
            )
        return jobs
