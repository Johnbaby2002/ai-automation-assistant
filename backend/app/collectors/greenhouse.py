from __future__ import annotations

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode


class GreenhouseCollector(JobCollector):
    source_name = "greenhouse"

    def __init__(self, board_token: str) -> None:
        self.board_token = board_token

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def collect(self) -> list[NormalizedJob]:
        url = f"https://boards-api.greenhouse.io/v1/boards/{self.board_token}/jobs?content=true"
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(url)
            response.raise_for_status()
            payload = response.json()

        jobs: list[NormalizedJob] = []
        for item in payload.get("jobs", []):
            location = (item.get("location") or {}).get("name")
            description = clean_html(item.get("content"))
            title = item.get("title") or "Untitled role"
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=f"{self.board_token}:{item.get('id')}",
                    title=title,
                    company=self.board_token,
                    location=location,
                    description=description,
                    apply_url=item.get("absolute_url") or "",
                    job_url=item.get("absolute_url"),
                    work_mode=detect_work_mode(" ".join([title, location or "", description])),
                    raw_payload=item,
                )
            )
        return jobs
