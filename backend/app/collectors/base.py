from __future__ import annotations

import hashlib
import re
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from app.models import WorkMode


@dataclass(slots=True)
class NormalizedJob:
    source: str
    source_id: str
    title: str
    company: str
    location: str | None
    description: str
    apply_url: str
    work_mode: WorkMode = WorkMode.unknown
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str | None = None
    job_url: str | None = None
    posted_at: datetime | None = None
    raw_payload: dict[str, Any] | None = None

    @property
    def canonical_hash(self) -> str:
        key = "|".join(
            [
                self.company.lower().strip(),
                self.title.lower().strip(),
                self.location.lower().strip() if self.location else "",
                self.apply_url.lower().strip(),
            ]
        )
        return hashlib.sha256(key.encode("utf-8")).hexdigest()

    def as_insert(self) -> dict[str, Any]:
        source_id = self.source_id.strip()
        if len(source_id) > 255:
            source_id = f"sha256:{hashlib.sha256(source_id.encode('utf-8')).hexdigest()}"

        return {
            "source": self.source,
            "source_id": source_id,
            "canonical_hash": self.canonical_hash,
            "title": self.title[:255],
            "company": self.company[:255],
            "location": self.location[:255] if self.location else None,
            "work_mode": self.work_mode,
            "salary_min": self.salary_min,
            "salary_max": self.salary_max,
            "currency": self.currency,
            "description": self.description,
            "apply_url": self.apply_url,
            "job_url": self.job_url,
            "posted_at": self.posted_at,
            "raw_payload": self.raw_payload or {},
        }


class JobCollector(ABC):
    source_name: str

    @abstractmethod
    async def collect(self) -> list[NormalizedJob]:
        raise NotImplementedError


def detect_work_mode(text: str) -> WorkMode:
    lowered = text.lower()
    if "remote" in lowered:
        return WorkMode.remote
    if "hybrid" in lowered:
        return WorkMode.hybrid
    if "on-site" in lowered or "onsite" in lowered or "office" in lowered:
        return WorkMode.onsite
    return WorkMode.unknown


def clean_html(value: str | None) -> str:
    if not value:
        return ""
    text = re.sub(r"<[^>]+>", " ", value)
    return re.sub(r"\s+", " ", text).strip()
