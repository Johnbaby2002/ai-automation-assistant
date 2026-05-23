from __future__ import annotations

import re

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode


class CompanyPageCollector(JobCollector):
    source_name = "company_page"

    def __init__(self, company: str, careers_url: str) -> None:
        self.company = company
        self.careers_url = careers_url

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=4))
    async def collect(self) -> list[NormalizedJob]:
        async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:
            response = await client.get(self.careers_url)
            response.raise_for_status()

        text = clean_html(response.text)
        title_matches = re.findall(r"([A-Z][A-Za-z0-9 /+-]{3,80}(?:Engineer|Developer|Manager|Designer|Analyst))", text)
        jobs: list[NormalizedJob] = []
        for title in sorted(set(title_matches))[:20]:
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=f"{self.careers_url}:{title}",
                    title=title,
                    company=self.company,
                    location=None,
                    description=text[:5000],
                    apply_url=self.careers_url,
                    job_url=self.careers_url,
                    work_mode=detect_work_mode(text),
                    raw_payload={"careers_url": self.careers_url},
                )
            )
        return jobs
