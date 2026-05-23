from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, EmailStr, Field, HttpUrl

from app.models import ApplicationStatus, WorkMode


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = None


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    full_name: str | None
    is_active: bool


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class PreferenceBase(BaseModel):
    job_titles: list[str] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
    locations: list[str] = Field(default_factory=list)
    work_modes: list[WorkMode] = Field(default_factory=list)
    salary_min: int | None = None
    industries: list[str] = Field(default_factory=list)
    experience_level: str | None = None
    preferred_languages: list[str] = Field(default_factory=list)
    blacklist_keywords: list[str] = Field(default_factory=list)
    preferred_companies: list[str] = Field(default_factory=list)
    telegram_chat_id: str | None = None
    email_notifications_enabled: bool = False
    telegram_notifications_enabled: bool = True
    notification_threshold: int = Field(default=75, ge=0, le=100)


class PreferenceRead(PreferenceBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID


class ResumeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filename: str
    extracted_skills: list[str]
    extracted_experience: list[dict[str, Any]]
    extracted_technologies: list[str]
    extracted_education: list[str]
    created_at: datetime


class JobRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    source: str
    title: str
    company: str
    location: str | None
    work_mode: WorkMode
    salary_min: int | None
    salary_max: int | None
    currency: str | None
    description: str
    apply_url: str
    posted_at: datetime | None
    created_at: datetime


class JobMatchRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    score: int
    matching_skills: list[str]
    missing_skills: list[str]
    explanation: str
    application_chance: int
    summary: str
    cover_letter_draft: str | None
    rejection_prediction: str | None
    notified_at: datetime | None
    job: JobRead


class SavedSearchCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    query: str | None = None
    filters: dict[str, Any] = Field(default_factory=dict)
    is_active: bool = True


class SavedSearchRead(SavedSearchCreate):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID


class ApplicationCreate(BaseModel):
    job_id: uuid.UUID
    status: ApplicationStatus = ApplicationStatus.wishlist
    notes: str | None = None


class ApplicationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    status: ApplicationStatus
    notes: str | None
    applied_at: datetime | None
    job: JobRead


class AnalyticsRead(BaseModel):
    total_jobs: int
    total_matches: int
    high_matches: int
    applications_by_status: dict[str, int]
    top_skills: list[tuple[str, int]]


class CollectResponse(BaseModel):
    collected: int
    inserted: int
    matched: int


class CoverLetterRequest(BaseModel):
    job_match_id: uuid.UUID
    language: str | None = Field(default=None, max_length=80)


class CoverLetterResponse(BaseModel):
    cover_letter: str
    language: str = "Original"


class TranslateCoverLetterRequest(BaseModel):
    text: str = Field(min_length=20)
    target_language: str = Field(min_length=2, max_length=80)


class TranslateCoverLetterResponse(BaseModel):
    text: str
    language: str


class ManualJobCreate(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    company: str = Field(min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    apply_url: str
    candidate_urls: list[str] = Field(default_factory=list)
    description: str = Field(min_length=30)


class JobTextImportCreate(BaseModel):
    raw_text: str = Field(min_length=80, max_length=60000)
    apply_url: str | None = Field(default=None, max_length=4000)


class InboundJobCreate(ManualJobCreate):
    source: str = Field(default="inbound_email", max_length=80)


class InboundBulkResponse(BaseModel):
    imported: int
    duplicates: int
    failed: int
    matched: int
    errors: list[str] = Field(default_factory=list)
