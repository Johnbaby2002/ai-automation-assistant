from __future__ import annotations

import base64
from datetime import datetime
from typing import Any

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode
from app.core.config import settings


class ArbeitsagenturCollector(JobCollector):
    source_name = "arbeitsagentur"
    search_endpoint = "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs"
    detail_endpoint = "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobdetails"

    def __init__(self, query: str, location: str | None = None) -> None:
        self.query = query
        self.location = location

    @retry(stop=stop_after_attempt(2), wait=wait_exponential(multiplier=1, min=1, max=6))
    async def collect(self) -> list[NormalizedJob]:
        headers = {"X-API-Key": settings.arbeitsagentur_api_key}
        params = {
            "was": self.query,
            "wo": self.location or "Bayern",
            "umkreis": 50,
            "page": 1,
            "size": 25,
            "pav": "false",
            "veroeffentlichtseit": 14,
            # 34 includes internship/trainee; 1 catches working-student jobs often posted as normal employment.
            "angebotsart": "1;34",
        }
        async with httpx.AsyncClient(timeout=30, follow_redirects=True, headers=headers) as client:
            response = await client.get(self.search_endpoint, params=params)
            response.raise_for_status()
            payload = response.json()
            items = payload.get("stellenangebote") or payload.get("jobs") or []
            details = await self._details_for_items(client, items[:10])

        jobs: list[NormalizedJob] = []
        for item in items:
            refnr = item.get("refnr") or item.get("referenznummer") or item.get("hashId")
            detail = details.get(str(refnr), {})
            title = (
                detail.get("stellenangebotsTitel")
                or item.get("titel")
                or item.get("beruf")
                or item.get("stellenangebotsTitel")
                or "Untitled role"
            )
            company = (
                detail.get("arbeitgeber")
                or item.get("arbeitgeber")
                or item.get("firma")
                or "Unknown company"
            )
            location = (
                item.get("arbeitsort", {}).get("ort")
                if isinstance(item.get("arbeitsort"), dict)
                else item.get("arbeitsort")
            ) or self.location
            description = clean_html(
                detail.get("stellenangebotsBeschreibung")
                or detail.get("aufgaben")
                or item.get("beschreibung")
                or title
            )
            apply_url = (
                detail.get("externeUrl")
                or item.get("externeUrl")
                or f"https://www.arbeitsagentur.de/jobsuche/jobdetail/{refnr}"
            )
            posted_at = self._parse_date(item.get("aktuelleVeroeffentlichungsdatum") or item.get("eintrittsdatum"))
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=str(refnr or apply_url or f"{company}:{title}:{location}"),
                    title=title,
                    company=company,
                    location=location,
                    description=description,
                    apply_url=apply_url,
                    job_url=apply_url,
                    work_mode=detect_work_mode(" ".join([title, location or "", description])),
                    posted_at=posted_at,
                    raw_payload={"search": item, "detail": detail},
                )
            )
        return jobs

    async def _details_for_items(self, client: httpx.AsyncClient, items: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
        details: dict[str, dict[str, Any]] = {}
        for item in items:
            refnr = item.get("refnr") or item.get("referenznummer")
            if not refnr:
                continue
            encoded = base64.b64encode(str(refnr).encode("utf-8")).decode("ascii")
            try:
                response = await client.get(f"{self.detail_endpoint}/{encoded}")
                if response.status_code == 200:
                    details[str(refnr)] = response.json()
            except httpx.HTTPError:
                continue
        return details

    def _parse_date(self, value: object) -> datetime | None:
        if not value:
            return None
        for candidate in (str(value), str(value).replace("Z", "+00:00")):
            try:
                return datetime.fromisoformat(candidate)
            except ValueError:
                continue
        return None
