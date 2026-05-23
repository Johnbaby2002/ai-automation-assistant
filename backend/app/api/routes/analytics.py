from __future__ import annotations

from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.api.schemas import AnalyticsRead
from app.db.session import get_session
from app.models import JobMatch, User
from app.repositories.applications import ApplicationRepository
from app.repositories.jobs import JobRepository

router = APIRouter()


@router.get("", response_model=AnalyticsRead)
async def analytics(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> AnalyticsRead:
    total_jobs = await JobRepository(session).count_jobs()
    result = await session.execute(select(JobMatch).where(JobMatch.user_id == user.id))
    matches = list(result.scalars().all())
    high_matches = sum(1 for match in matches if match.score >= 75)
    skills = Counter(skill for match in matches for skill in match.matching_skills)
    result_count = await session.execute(select(func.count()).select_from(JobMatch).where(JobMatch.user_id == user.id))
    total_matches = int(result_count.scalar_one())
    return AnalyticsRead(
        total_jobs=total_jobs,
        total_matches=total_matches,
        high_matches=high_matches,
        applications_by_status=await ApplicationRepository(session).counts_by_status(user.id),
        top_skills=skills.most_common(10),
    )
