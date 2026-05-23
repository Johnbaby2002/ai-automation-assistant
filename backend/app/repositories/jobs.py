from __future__ import annotations

import uuid
from collections.abc import Sequence

from sqlalchemy import Select, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models import Job, JobMatch


class JobRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_jobs(self, limit: int = 50, offset: int = 0, query: str | None = None) -> Sequence[Job]:
        stmt: Select[tuple[Job]] = select(Job).order_by(Job.created_at.desc()).limit(limit).offset(offset)
        if query:
            pattern = f"%{query}%"
            stmt = stmt.where(
                (Job.title.ilike(pattern))
                | (Job.company.ilike(pattern))
                | (Job.location.ilike(pattern))
                | (Job.source.ilike(pattern))
                | (Job.description.ilike(pattern))
            )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def count_jobs(self) -> int:
        result = await self.session.execute(select(func.count()).select_from(Job))
        return int(result.scalar_one())

    async def get_by_canonical_hash(self, canonical_hash: str) -> Job | None:
        result = await self.session.execute(select(Job).where(Job.canonical_hash == canonical_hash))
        return result.scalar_one_or_none()

    async def insert_many_ignore_duplicates(self, jobs: list[dict]) -> list[Job]:
        inserted: list[Job] = []
        for payload in jobs:
            stmt = insert(Job).values(**payload).on_conflict_do_nothing().returning(Job.id)
            result = await self.session.execute(stmt)
            job_id = result.scalar_one_or_none()
            if job_id:
                job = await self.session.get(Job, job_id)
                if job:
                    inserted.append(job)
        await self.session.flush()
        return inserted

    async def get_match(self, user_id: uuid.UUID, job_id: uuid.UUID) -> JobMatch | None:
        result = await self.session.execute(
            select(JobMatch).where(JobMatch.user_id == user_id, JobMatch.job_id == job_id)
        )
        return result.scalar_one_or_none()

    async def upsert_match(self, values: dict) -> JobMatch:
        match = await self.get_match(values["user_id"], values["job_id"])
        if match is None:
            match = JobMatch(**values)
            self.session.add(match)
        else:
            for key, value in values.items():
                setattr(match, key, value)
        await self.session.flush()
        return match

    async def list_matches(self, user_id: uuid.UUID, limit: int = 50, min_score: int = 0) -> Sequence[JobMatch]:
        result = await self.session.execute(
            select(JobMatch)
            .where(JobMatch.user_id == user_id, JobMatch.score >= min_score)
            .options(selectinload(JobMatch.job))
            .order_by(JobMatch.score.desc(), JobMatch.created_at.desc())
            .limit(limit)
        )
        return result.scalars().all()
