from __future__ import annotations

import logging

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.core.config import settings
from app.db.session import SessionLocal
from app.services.jobs import JobCollectionService

logger = logging.getLogger(__name__)


class SchedulerService:
    def __init__(self) -> None:
        self.scheduler = AsyncIOScheduler(timezone="UTC")

    def start(self) -> None:
        self.scheduler.add_job(
            self.collect_jobs,
            "interval",
            minutes=settings.collection_interval_minutes,
            id="collect_jobs",
            replace_existing=True,
            max_instances=1,
        )
        self.scheduler.start()
        logger.info("Scheduler started with %s minute interval", settings.collection_interval_minutes)

    async def collect_jobs(self) -> None:
        async with SessionLocal() as session:
            result = await JobCollectionService(session).collect_score_and_notify()
            logger.info("Collection finished: %s", result)

    def shutdown(self) -> None:
        if self.scheduler.running:
            self.scheduler.shutdown(wait=False)
