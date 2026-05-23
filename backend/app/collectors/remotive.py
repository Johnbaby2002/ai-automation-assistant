from __future__ import annotations

from datetime import datetime

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode


class RemotiveCollector(JobCollector):
    source_name = "remotive"
    endpoint = "https://remotive.com/api/remote-jobs"

    def __init__(self, query: str) -> None:
        self.query = query

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def collect(self) -> list[NormalizedJob]:
        async with httpx.AsyncClient(timeout=25, follow_redirects=True) as client:
            response = await client.get(self.endpoint, params={"search": self.query, "limit": 25})
            response.raise_for_status()
            payload = response.json()

        jobs: list[NormalizedJob] = []
        for item in payload.get("jobs", []):
            title = item.get("title") or "Untitled role"
            company = item.get("company_name") or "Unknown company"
            location = item.get("candidate_required_location") or "Remote"
            description = clean_html(item.get("description")) or title
            apply_url = item.get("url") or ""
            posted_at = None
            if item.get("publication_date"):
                try:
                    posted_at = datetime.fromisoformat(str(item["publication_date"]).replace("Z", "+00:00"))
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
                    work_mode=detect_work_mode(" ".join([title, location or "", description, "remote"])),
                    posted_at=posted_at,
                    raw_payload=item,
                )
            )
        return jobs
