from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import ManualJobCreate
from app.collectors.base import NormalizedJob, detect_work_mode
from app.models import JobMatch, User
from app.repositories.jobs import JobRepository
from app.services.jobs import JobCollectionService
from app.services.link_quality import choose_best_apply_url


class JobImportService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repository = JobRepository(session)

    async def import_and_score(self, payload: ManualJobCreate, user: User, source: str = "manual") -> JobMatch:
        apply_url = choose_best_apply_url(payload.apply_url, payload.candidate_urls)
        normalized = NormalizedJob(
            source=source,
            source_id=apply_url or f"{payload.company}:{payload.title}",
            title=payload.title,
            company=payload.company,
            location=payload.location,
            description=payload.description,
            apply_url=apply_url,
            job_url=apply_url,
            work_mode=detect_work_mode(" ".join([payload.title, payload.location or "", payload.description])),
            raw_payload=payload.model_dump(),
        )
        jobs = await self.repository.insert_many_ignore_duplicates([normalized.as_insert()])
        job = jobs[0] if jobs else await self.repository.get_by_canonical_hash(normalized.canonical_hash)
        if job is None:
            raise ValueError("Job already exists but could not be loaded")
        match = await JobCollectionService(self.session).score_job_for_user(user, job)
        if match is None:
            raise ValueError("Job could not be scored")
        return match
