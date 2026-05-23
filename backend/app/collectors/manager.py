from __future__ import annotations

import asyncio
import logging

from app.collectors.adzuna import AdzunaCollector
from app.collectors.arbeitsagentur import ArbeitsagenturCollector
from app.collectors.arbeitnow import ArbeitnowCollector
from app.collectors.base import JobCollector, NormalizedJob
from app.collectors.company_pages import CompanyPageCollector
from app.collectors.email_alerts import EmailAlertCollector
from app.collectors.google_search import GoogleSearchCollector
from app.collectors.greenhouse import GreenhouseCollector
from app.collectors.jooble import JoobleCollector
from app.collectors.lever import LeverCollector
from app.collectors.remotive import RemotiveCollector
from app.collectors.rss import RssCollector
from app.core.config import settings

logger = logging.getLogger(__name__)


class CollectorManager:
    def __init__(self, collectors: list[JobCollector] | None = None) -> None:
        self.collectors = collectors or self.default_collectors()

    @staticmethod
    def default_collectors() -> list[JobCollector]:
        collectors: list[JobCollector] = []
        if settings.arbeitnow_enabled:
            collectors.append(ArbeitnowCollector())
        if settings.adzuna_enabled and settings.adzuna_app_id and settings.adzuna_app_key:
            for query in settings.source_search_queries:
                for location in settings.source_search_locations:
                    collectors.append(AdzunaCollector(query, location))
        if settings.jooble_enabled and settings.jooble_api_key:
            for query in settings.source_search_queries:
                for location in settings.source_search_locations:
                    collectors.append(JoobleCollector(query, location))
        if settings.google_search_enabled and settings.google_search_api_key and settings.google_search_cx:
            for query in settings.source_search_queries:
                for location in settings.source_search_locations:
                    collectors.append(GoogleSearchCollector(query, location))
        if settings.arbeitsagentur_enabled:
            for query in settings.source_search_queries:
                for location in settings.source_search_locations:
                    collectors.append(ArbeitsagenturCollector(query, location))
        if settings.remotive_enabled:
            for query in settings.source_search_queries:
                collectors.append(RemotiveCollector(query))
        collectors.extend(GreenhouseCollector(board) for board in settings.greenhouse_boards)
        collectors.extend(LeverCollector(company) for company in settings.lever_companies)
        collectors.extend(RssCollector(feed) for feed in settings.rss_feeds)
        collectors.extend(
            CompanyPageCollector(company, url)
            for company, url in (CollectorManager._parse_company_page(entry) for entry in settings.company_career_pages)
            if company and url
        )
        if settings.email_alerts_enabled:
            collectors.append(EmailAlertCollector())
        return collectors

    @staticmethod
    def _parse_company_page(entry: str) -> tuple[str, str]:
        if "|" in entry:
            company, url = entry.split("|", 1)
            return company.strip(), url.strip()
        url = entry.strip()
        company = url.split("//")[-1].split("/")[0].replace("www.", "")
        return company, url

    async def collect_all(self) -> list[NormalizedJob]:
        results = await asyncio.gather(
            *(collector.collect() for collector in self.collectors),
            return_exceptions=True,
        )
        jobs: list[NormalizedJob] = []
        for collector, result in zip(self.collectors, results, strict=False):
            if isinstance(result, Exception):
                logger.exception("Collector %s failed: %s", collector.source_name, result)
                continue
            jobs.extend(result)
        return jobs
