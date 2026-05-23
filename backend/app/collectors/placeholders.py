from __future__ import annotations

from app.collectors.base import JobCollector, NormalizedJob


class IndeedCollector(JobCollector):
    source_name = "indeed"

    async def collect(self) -> list[NormalizedJob]:
        return []


class LinkedInCollector(JobCollector):
    source_name = "linkedin"

    async def collect(self) -> list[NormalizedJob]:
        return []
