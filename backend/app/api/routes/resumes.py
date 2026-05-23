from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user
from app.api.schemas import ResumeRead
from app.db.session import get_session
from app.models import Resume, User
from app.repositories.resumes import ResumeRepository
from app.services.jobs import JobCollectionService
from app.services.resumes import ResumeProcessingError, ResumeProcessor

router = APIRouter()


@router.post("", response_model=ResumeRead, status_code=201)
async def upload_resume(
    file: UploadFile = File(...),
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> Resume:
    processor = ResumeProcessor()
    try:
        text = await processor.extract_text(file)
    except ResumeProcessingError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    structured = processor.structure(text)
    resume = Resume(
        user_id=user.id,
        filename=file.filename or "resume",
        content_type=file.content_type,
        raw_text=text,
        extracted_skills=structured["skills"],
        extracted_experience=structured["experience"],
        extracted_technologies=structured["technologies"],
        extracted_education=structured["education"],
        is_primary=True,
    )
    created = await ResumeRepository(session).create(resume)
    await JobCollectionService(session).score_existing_jobs_for_user(user)
    await session.commit()
    return created


@router.get("", response_model=list[ResumeRead])
async def list_resumes(
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> list[Resume]:
    return list(await ResumeRepository(session).list_for_user(user.id))
