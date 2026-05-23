from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import InboundBulkResponse, InboundJobCreate, JobMatchRead
from app.core.config import settings
from app.db.session import get_session
from app.repositories.users import UserRepository
from app.services.imports import JobImportService

router = APIRouter()


async def _resolve_inbound_user(session: AsyncSession, x_inbound_token: str | None):
    if not settings.inbound_import_enabled:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbound import is disabled")
    if not settings.inbound_import_token or x_inbound_token != settings.inbound_import_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid inbound token")
    if not settings.inbound_import_user_email:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Inbound user is not configured")

    user = await UserRepository(session).get_by_email(settings.inbound_import_user_email)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inbound user not found")
    return user


@router.post("/jobs", response_model=JobMatchRead, status_code=201)
async def import_inbound_job(
    payload: InboundJobCreate,
    x_inbound_token: str | None = Header(default=None),
    session: AsyncSession = Depends(get_session),
) -> JobMatchRead:
    user = await _resolve_inbound_user(session, x_inbound_token)

    try:
        match = await JobImportService(session).import_and_score(payload, user, source=payload.source)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    await session.commit()
    await session.refresh(match, ["job"])
    return match


@router.post("/jobs/bulk", response_model=InboundBulkResponse, status_code=201)
async def import_inbound_jobs_bulk(
    payload: list[InboundJobCreate],
    x_inbound_token: str | None = Header(default=None),
    session: AsyncSession = Depends(get_session),
) -> InboundBulkResponse:
    user = await _resolve_inbound_user(session, x_inbound_token)
    service = JobImportService(session)
    imported = 0
    duplicates = 0
    failed = 0
    matched = 0
    errors: list[str] = []

    for index, item in enumerate(payload):
        try:
            await service.import_and_score(item, user, source=item.source)
            imported += 1
            matched += 1
        except ValueError as exc:
            message = str(exc)
            if "already exists" in message.lower():
                duplicates += 1
            else:
                failed += 1
                errors.append(f"item {index}: {message}")
        except Exception as exc:  # noqa: BLE001 - keep bulk imports resilient for n8n batches.
            failed += 1
            errors.append(f"item {index}: {exc}")

    await session.commit()
    return InboundBulkResponse(imported=imported, duplicates=duplicates, failed=failed, matched=matched, errors=errors[:20])
