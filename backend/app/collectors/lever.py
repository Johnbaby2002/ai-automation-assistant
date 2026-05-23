from __future__ import annotations

from datetime import datetime, timezone

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode


class LeverCollector(JobCollector):
    source_name = "lever"

    def __init__(self, company: str) -> None:
        self.company = company

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def collect(self) -> list[NormalizedJob]:
        url = f"https://api.lever.co/v0/postings/{self.company}?mode=json"
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(url)
            response.raise_for_status()
            payload = response.json()

        jobs: list[NormalizedJob] = []
        for item in payload:
            location = (item.get("categories") or {}).get("location")
            description = clean_html(item.get("descriptionPlain") or item.get("description"))
            title = item.get("text") or "Untitled role"
            created_at = item.get("createdAt")
            posted_at = (
                datetime.fromtimestamp(created_at / 1000, tz=timezone.utc) if isinstance(created_at, int) else None
            )
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=f"{self.company}:{item.get('id')}",
                    title=title,
                    company=self.company,
                    location=location,
                    description=description,
                    apply_url=item.get("hostedUrl") or item.get("applyUrl") or "",
                    job_url=item.get("hostedUrl"),
                    work_mode=detect_work_mode(" ".join([title, location or "", description])),
                    posted_at=posted_at,
                    raw_payload=item,
                )
            )
        return jobs
