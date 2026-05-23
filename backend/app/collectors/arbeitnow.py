from __future__ import annotations

from datetime import datetime, timezone

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode


class ArbeitnowCollector(JobCollector):
    source_name = "arbeitnow"
    endpoint = "https://www.arbeitnow.com/api/job-board-api"

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def collect(self) -> list[NormalizedJob]:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(self.endpoint)
            response.raise_for_status()
            payload = response.json()

        jobs: list[NormalizedJob] = []
        for item in payload.get("data", []):
            description = clean_html(item.get("description"))
            title = item.get("title") or "Untitled role"
            company = item.get("company_name") or "Unknown company"
            location = item.get("location")
            slug = item.get("slug") or item.get("url") or f"{company}-{title}"
            posted = item.get("created_at")
            posted_at = datetime.fromtimestamp(posted, tz=timezone.utc) if isinstance(posted, int) else None
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=str(slug),
                    title=title,
                    company=company,
                    location=location,
                    description=description,
                    apply_url=item.get("url") or item.get("job_url") or "",
                    job_url=item.get("url"),
                    work_mode=detect_work_mode(" ".join([title, location or "", description])),
                    posted_at=posted_at,
                    raw_payload=item,
                )
            )
        return jobs
