from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.api.schemas import (
    CollectResponse,
    CoverLetterRequest,
    CoverLetterResponse,
    JobMatchRead,
    JobRead,
    JobTextImportCreate,
    ManualJobCreate,
    TranslateCoverLetterRequest,
    TranslateCoverLetterResponse,
)
from app.db.session import get_session
from app.models import User
from app.repositories.jobs import JobRepository
from app.repositories.preferences import PreferenceRepository
from app.repositories.resumes import ResumeRepository
from app.services.imports import JobImportService
from app.services.job_text_import import JobTextImportService
from app.services.jobs import JobCollectionService

router = APIRouter()


@router.get("", response_model=list[JobRead])
async def list_jobs(
    limit: int = Query(500, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    query: str | None = None,
    _: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> list:
    return list(await JobRepository(session).list_jobs(limit=limit, offset=offset, query=query))


@router.get("/matches", response_model=list[JobMatchRead])
async def list_matches(
    min_score: int = Query(0, ge=0, le=100),
    limit: int = Query(500, ge=1, le=1000),
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> list:
    return list(await JobRepository(session).list_matches(user.id, limit=limit, min_score=min_score))


@router.post("/collect", response_model=CollectResponse)
async def collect_jobs(
    _: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> CollectResponse:
    result = await JobCollectionService(session).collect_score_and_notify()
    return CollectResponse(**result)


@router.post("/manual", response_model=JobMatchRead, status_code=201)
async def import_manual_job(
    payload: ManualJobCreate,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> JobMatchRead:
    try:
        match = await JobImportService(session).import_and_score(payload, user, source="manual")
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    await session.commit()
    await session.refresh(match, ["job"])
    return match


@router.post("/from-text", response_model=JobMatchRead, status_code=201)
async def import_job_from_text(
    payload: JobTextImportCreate,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> JobMatchRead:
    try:
        manual_payload, source = await JobTextImportService().extract(payload)
        match = await JobImportService(session).import_and_score(manual_payload, user, source=source)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    await session.commit()
    await session.refresh(match, ["job"])
    return match


@router.post("/score-existing")
async def score_existing(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> dict[str, int]:
    matched = await JobCollectionService(session).score_existing_jobs_for_user(user)
    return {"matched": matched}


@router.post("/cover-letter", response_model=CoverLetterResponse)
async def cover_letter(
    payload: CoverLetterRequest,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> CoverLetterResponse:
    service = JobCollectionService(session)
    match = await service.get_match_with_job(payload.job_match_id, user.id)
    if match is None:
        raise HTTPException(status_code=404, detail="Job match not found")
    preference = await PreferenceRepository(session).get_for_user(user.id)
    resume = await ResumeRepository(session).primary_for_user(user.id)
    cover_letter = await service.matcher.generate_cover_letter(match.job, preference, resume)
    if payload.language and payload.language.lower() not in {"original", "auto"}:
        cover_letter = await service.matcher.translate_text(cover_letter, payload.language)
    match.cover_letter_draft = cover_letter
    await session.commit()
    return CoverLetterResponse(cover_letter=cover_letter, language=payload.language or "Original")


@router.post("/cover-letter/translate", response_model=TranslateCoverLetterResponse)
async def translate_cover_letter(
    payload: TranslateCoverLetterRequest,
    _: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> TranslateCoverLetterResponse:
    translated = await JobCollectionService(session).matcher.translate_text(payload.text, payload.target_language)
    return TranslateCoverLetterResponse(text=translated, language=payload.target_language)
