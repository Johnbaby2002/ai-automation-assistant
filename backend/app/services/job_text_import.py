from __future__ import annotations

import json
import re
from urllib.parse import quote_plus, urlparse

from openai import AsyncOpenAI

from app.api.schemas import JobTextImportCreate, ManualJobCreate
from app.core.config import settings


def _clean(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def _source_from_url(url: str | None) -> str:
    if not url:
        return "browser_capture"
    host = urlparse(url).netloc.lower().replace("www.", "")
    if "linkedin." in host:
        return "linkedin_capture"
    if "indeed." in host:
        return "indeed_capture"
    if "xing." in host:
        return "xing_capture"
    if "stepstone." in host:
        return "stepstone_capture"
    if "glassdoor." in host:
        return "glassdoor_capture"
    return "browser_capture"


def _guess_title(lines: list[str]) -> str:
    blockers = {"jobs", "job details", "company", "about us", "apply", "save", "share"}
    for line in lines[:30]:
        lowered = line.lower()
        if 5 <= len(line) <= 140 and not any(blocker == lowered for blocker in blockers):
            if any(term in lowered for term in ["student", "werkstudent", "intern", "praktikum", "analyst", "developer", "engineer", "assistant", "trainee", "data"]):
                return line[:255]
    return lines[0][:255] if lines else "Imported job"


def _guess_company(lines: list[str], title: str) -> str:
    for index, line in enumerate(lines[:40]):
        if line == title and index + 1 < len(lines):
            candidate = lines[index + 1]
            if 1 <= len(candidate) <= 120 and not re.search(r"\b(remote|hybrid|full.?time|part.?time|bayern|germany)\b", candidate, re.I):
                return candidate
    for pattern in (r"\bat\s+([A-ZÄÖÜ][\w .&+-]{1,90})", r"\bbei\s+([A-ZÄÖÜ][\w .&+-]{1,90})"):
        match = re.search(pattern, "\n".join(lines[:50]))
        if match:
            return _clean(match.group(1))[:255]
    return "Unknown company"


def _guess_location(text: str) -> str | None:
    candidates = [
        "Munich",
        "München",
        "Regensburg",
        "Nuremberg",
        "Nürnberg",
        "Augsburg",
        "Ingolstadt",
        "Erlangen",
        "Bavaria",
        "Bayern",
        "Remote",
        "Germany",
        "Deutschland",
    ]
    lowered = text.lower()
    found = [candidate for candidate in candidates if candidate.lower() in lowered]
    return ", ".join(dict.fromkeys(found[:3])) or None


def _normalize_url(url: str | None) -> str:
    if not url:
        return ""
    value = url.strip()
    if not value:
        return ""
    if value.startswith(("http://", "https://")):
        return value
    return f"https://{value}"


class JobTextImportService:
    def __init__(self) -> None:
        self.client = AsyncOpenAI(api_key=settings.openai_api_key) if settings.openai_api_key else None

    async def extract(self, payload: JobTextImportCreate) -> tuple[ManualJobCreate, str]:
        text = payload.raw_text.strip()
        if self.client is not None and settings.ai_provider.lower() in {"openai", "auto"}:
            try:
                return await self._openai_extract(payload)
            except Exception:
                pass
        return self._heuristic_extract(text, payload.apply_url)

    async def _openai_extract(self, payload: JobTextImportCreate) -> tuple[ManualJobCreate, str]:
        response = await self.client.chat.completions.create(
            model=settings.openai_model,
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Extract a job posting from copied browser text. Return JSON with title, company, "
                        "location, description. Do not invent facts. If a field is unknown, use an empty string. "
                        "The description should keep useful responsibilities, requirements, benefits, and role context."
                    ),
                },
                {
                    "role": "user",
                    "content": json.dumps({"apply_url": payload.apply_url, "raw_text": payload.raw_text[:24000]}, ensure_ascii=False),
                },
            ],
            temperature=0.1,
        )
        data = json.loads(response.choices[0].message.content or "{}")
        description = _clean(str(data.get("description") or payload.raw_text))
        title = (str(data.get("title") or "") or _guess_title(self._lines(payload.raw_text)))[:255]
        company = (str(data.get("company") or "") or _guess_company(self._lines(payload.raw_text), str(data.get("title") or "")))[:255]
        apply_url = _normalize_url(payload.apply_url) or self._search_url(title, company)
        manual = ManualJobCreate(
            title=title,
            company=company,
            location=(str(data.get("location") or "") or _guess_location(payload.raw_text))[:255] or None,
            apply_url=apply_url,
            candidate_urls=[apply_url],
            description=description if len(description) >= 80 else payload.raw_text,
        )
        return manual, _source_from_url(payload.apply_url)

    def _heuristic_extract(self, text: str, apply_url: str | None) -> tuple[ManualJobCreate, str]:
        lines = self._lines(text)
        title = _guess_title(lines)
        company = _guess_company(lines, title)
        normalized_url = _normalize_url(apply_url) or self._search_url(title, company)
        manual = ManualJobCreate(
            title=title,
            company=company,
            location=_guess_location(text),
            apply_url=normalized_url,
            candidate_urls=[normalized_url],
            description=text,
        )
        return manual, _source_from_url(apply_url)

    def _lines(self, text: str) -> list[str]:
        return [_clean(line) for line in text.splitlines() if 2 <= len(_clean(line)) <= 300]

    def _search_url(self, title: str, company: str) -> str:
        query = quote_plus(f"{title} {company} job")
        return f"https://www.google.com/search?q={query}"
