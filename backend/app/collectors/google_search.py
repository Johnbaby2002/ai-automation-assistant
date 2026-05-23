from __future__ import annotations

import re

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode
from app.core.config import settings
from app.services.link_quality import choose_best_apply_url


class GoogleSearchCollector(JobCollector):
    source_name = "google_search"
    endpoint = "https://www.googleapis.com/customsearch/v1"

    def __init__(self, query: str, location: str | None = None) -> None:
        self.query = query
        self.location = location

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def collect(self) -> list[NormalizedJob]:
        if not settings.google_search_api_key or not settings.google_search_cx:
            return []

        site_clause = " OR ".join(f"site:{site}" for site in settings.google_search_sites)
        query = f'({site_clause}) "{self.query}" "{self.location or "Bayern"}" job OR jobs OR stelle OR karriere'
        params = {
            "key": settings.google_search_api_key,
            "cx": settings.google_search_cx,
            "q": query,
            "num": 10,
            "dateRestrict": "m1",
            "safe": "active",
        }
        async with httpx.AsyncClient(timeout=25, follow_redirects=True) as client:
            response = await client.get(self.endpoint, params=params)
            response.raise_for_status()
            payload = response.json()

        jobs: list[NormalizedJob] = []
        for item in payload.get("items", []):
            link = item.get("link") or ""
            if not link:
                continue
            title = self._clean_title(item.get("title") or "Job search result")
            company = self._infer_company(item)
            description = clean_html(item.get("snippet")) or title
            apply_url = choose_best_apply_url(link)
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=apply_url,
                    title=title,
                    company=company,
                    location=self.location,
                    description=description,
                    apply_url=apply_url,
                    job_url=apply_url,
                    work_mode=detect_work_mode(" ".join([title, self.location or "", description])),
                    raw_payload=item,
                )
            )
        return jobs

    def _clean_title(self, title: str) -> str:
        cleaned = re.sub(r"\s*[-|]\s*(LinkedIn|Indeed|StepStone|XING|Glassdoor).*$", "", title, flags=re.IGNORECASE)
        return cleaned.strip()[:255] or "Job search result"

    def _infer_company(self, item: dict) -> str:
        display_link = str(item.get("displayLink") or item.get("link") or "")
        title = str(item.get("title") or "")
        if "linkedin." in display_link:
            return "LinkedIn via Google"
        if "indeed." in display_link:
            return "Indeed via Google"
        if "stepstone." in display_link:
            return "StepStone via Google"
        if "xing." in display_link:
            return "XING via Google"
        if "glassdoor." in display_link:
            return "Glassdoor via Google"
        company_match = re.search(r"\bat\s+([^|-]+)", title, flags=re.IGNORECASE)
        return company_match.group(1).strip() if company_match else display_link.replace("www.", "") or "Google result"
