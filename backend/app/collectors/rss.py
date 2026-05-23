from __future__ import annotations

import xml.etree.ElementTree as ET

import httpx
from tenacity import retry, stop_after_attempt, wait_exponential

from app.collectors.base import JobCollector, NormalizedJob, clean_html, detect_work_mode


class RssCollector(JobCollector):
    source_name = "rss"

    def __init__(self, feed_url: str) -> None:
        self.feed_url = feed_url

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=8))
    async def collect(self) -> list[NormalizedJob]:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.get(self.feed_url)
            response.raise_for_status()

        root = ET.fromstring(response.text)
        jobs: list[NormalizedJob] = []
        for item in root.findall(".//item"):
            title = item.findtext("title") or "Untitled role"
            link = item.findtext("link") or ""
            description = clean_html(item.findtext("description"))
            company = self.feed_url.split("//")[-1].split("/")[0]
            jobs.append(
                NormalizedJob(
                    source=self.source_name,
                    source_id=link or f"{self.feed_url}:{title}",
                    title=title,
                    company=company,
                    location=None,
                    description=description,
                    apply_url=link,
                    job_url=link,
                    work_mode=detect_work_mode(" ".join([title, description])),
                    raw_payload={"feed_url": self.feed_url, "title": title, "link": link},
                )
            )
        return jobs
