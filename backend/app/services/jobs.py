from __future__ import annotations

import logging

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from sqlalchemy import select

from app.ai.matcher import AiMatcher
from app.collectors.manager import CollectorManager
from app.models import Job, JobMatch, User
from app.repositories.jobs import JobRepository
from app.repositories.notifications import NotificationRepository
from app.repositories.preferences import PreferenceRepository
from app.repositories.resumes import ResumeRepository
from app.repositories.users import UserRepository
from app.services.notifications import NotificationService

logger = logging.getLogger(__name__)


class JobCollectionService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.jobs = JobRepository(session)
        self.users = UserRepository(session)
        self.preferences = PreferenceRepository(session)
        self.resumes = ResumeRepository(session)
        self.matcher = AiMatcher()
        self.notifications = NotificationService(NotificationRepository(session))
        self.collectors = CollectorManager()

    async def collect_score_and_notify(self) -> dict[str, int]:
        normalized_jobs = await self.collectors.collect_all()
        inserted = await self.jobs.insert_many_ignore_duplicates([job.as_insert() for job in normalized_jobs if job.apply_url])
        users = await self.users.list_active()
        matched = 0
        for user in users:
            for job in inserted:
                match = await self.score_job_for_user(user, job)
                if match:
                    matched += 1
        await self.session.commit()
        return {"collected": len(normalized_jobs), "inserted": len(inserted), "matched": matched}

    async def score_existing_jobs_for_user(self, user: User) -> int:
        result = await self.session.execute(select(Job).order_by(Job.created_at.desc()).limit(200))
        jobs = result.scalars().all()
        count = 0
        for job in jobs:
            if await self.score_job_for_user(user, job):
                count += 1
        await self.session.commit()
        return count

    async def score_job_for_user(self, user: User, job: Job) -> JobMatch | None:
        preference = await self.preferences.get_for_user(user.id)
        resume = await self.resumes.primary_for_user(user.id)
        result = await self.matcher.score(job, preference, resume)
        match = await self.jobs.upsert_match(
            {
                "user_id": user.id,
                "job_id": job.id,
                "score": result.score,
                "matching_skills": result.matching_skills,
                "missing_skills": result.missing_skills,
                "explanation": result.explanation,
                "application_chance": result.application_chance,
                "summary": result.summary,
                "cover_letter_draft": result.cover_letter_draft,
                "rejection_prediction": result.rejection_prediction,
            }
        )
        match.job = job
        await self.notifications.notify_match(user, preference, match)
        return match

    async def get_match_with_job(self, match_id, user_id) -> JobMatch | None:
        result = await self.session.execute(
            select(JobMatch)
            .where(JobMatch.id == match_id, JobMatch.user_id == user_id)
            .options(selectinload(JobMatch.job))
        )
        return result.scalar_one_or_none()
