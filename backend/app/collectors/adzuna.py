from __future__ import annotations

from datetime import datetime

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode
from app.core.config import settings


class AdzunaCollector(JobCollector):
    source_name = "adzuna"

    def __init__(self, query: str, location: str | None = None) -> None:
        self.query = query
        self.location = location

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def collect(self) -> list[NormalizedJob]:
        if not settings.adzuna_app_id or not settings.adzuna_app_key:
            return []

        url = f"https://api.adzuna.com/v1/api/jobs/{settings.adzuna_country}/search/1"
        params = {
            "app_id": settings.adzuna_app_id,
            "app_key": settings.adzuna_app_key,
            "results_per_page": 25,
            "what": self.query,
            "content-type": "application/json",
            "sort_by": "date",
        }
        if self.location:
            params["where"] = self.location

        async with httpx.AsyncClient(timeout=25, follow_redirects=True) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            payload = response.json()

        jobs: list[NormalizedJob] = []
        for item in payload.get("results", []):
            title = item.get("title") or "Untitled role"
            company = (item.get("company") or {}).get("display_name") or "Unknown company"
            location = ", ".join((item.get("location") or {}).get("area") or []) or self.location
            description = clean_html(item.get("description")) or title
            apply_url = item.get("redirect_url") or item.get("adref") or ""
            posted_at = None
            if item.get("created"):
                try:
                    posted_at = datetime.fromisoformat(str(item["created"]).replace("Z", "+00:00"))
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
                    salary_min=int(item["salary_min"]) if item.get("salary_min") else None,
                    salary_max=int(item["salary_max"]) if item.get("salary_max") else None,
                    currency=item.get("salary_currency"),
                    work_mode=detect_work_mode(" ".join([title, location or "", description])),
                    posted_at=posted_at,
                    raw_payload=item,
                )
            )
        return jobs
