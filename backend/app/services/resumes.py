from __future__ import annotations

import io
import re
from collections import OrderedDict
from typing import Any

from docx import Document
from fastapi import UploadFile
from pypdf import PdfReader


class ResumeProcessingError(ValueError):
    pass


TECH_SKILLS = [
    "Python",
    "Pandas",
    "SQL",
    "React",
    "TypeScript",
    "JavaScript",
    "Tailwind CSS",
    "Flask",
    "FastAPI",
    "MongoDB",
    "MongoDB Atlas",
    "Streamlit",
    "Ollama",
    "OpenAI",
    "Pinecone",
    "Gmail",
    "REST APIs",
    "API integration",
    "n8n",
    "RAG",
    "Prompt Engineering",
    "Data Analytics",
    "Data Visualization",
    "Looker Studio",
    "Workflow Automation",
    "Medical Documentation",
    "Medical Data Management",
    "Digital Health",
    "Health Informatics",
    "AI chatbot development",
]

SECTION_ALIASES = {
    "summary": ["summary", "profile", "about", "profil"],
    "projects": ["projects", "project experience", "projekte"],
    "skills": ["skills", "fähigkeiten", "faehigkeiten", "technical skills", "kompetenzen"],
    "languages": ["languages", "sprachen"],
    "education": ["education", "abschlüsse und ausbildungen", "abschluesse und ausbildungen", "ausbildung"],
    "experience": ["experience", "employment", "work history", "berufserfahrung"],
}


class ResumeProcessor:
    async def extract_text(self, upload: UploadFile) -> str:
        content = await upload.read()
        filename = upload.filename or ""
        content_type = upload.content_type or ""
        if filename.lower().endswith(".pdf") or content_type == "application/pdf":
            return self._extract_pdf(content)
        if filename.lower().endswith(".docx") or "wordprocessingml" in content_type:
            return self._extract_docx(content)
        if filename.lower().endswith(".txt") or content_type.startswith("text/"):
            return content.decode("utf-8", errors="ignore")
        raise ResumeProcessingError("Only PDF, DOCX, and TXT resumes are supported.")

    def structure(self, text: str) -> dict[str, Any]:
        cleaned = self._clean_text(text)
        sections = self._sections(cleaned)
        skills = self._extract_skills(cleaned)
        projects = self._extract_projects(cleaned)
        experience = self._extract_section_items(cleaned, SECTION_ALIASES["experience"])
        education = self._extract_education(sections.get("education", []))
        languages = self._extract_section_items(cleaned, SECTION_ALIASES["languages"])
        technologies = [
            skill
            for skill in skills
            if skill.lower()
            in {
                "python",
                "pandas",
                "sql",
                "react",
                "typescript",
                "javascript",
                "tailwind css",
                "flask",
                "fastapi",
                "mongodb",
                "mongodb atlas",
                "streamlit",
                "ollama",
                "openai",
                "pinecone",
                "rest apis",
                "n8n",
            }
        ]
        return {
            "skills": skills,
            "experience": [{"type": "project", **item} for item in projects[:8]]
            + [{"type": "experience", "text": item} for item in experience[:8]]
            + [{"type": "language", "text": item} for item in languages[:4]],
            "technologies": technologies,
            "education": education[:10],
        }

    def _extract_pdf(self, content: bytes) -> str:
        reader = PdfReader(io.BytesIO(content))
        return "\n".join(page.extract_text() or "" for page in reader.pages)

    def _extract_docx(self, content: bytes) -> str:
        document = Document(io.BytesIO(content))
        return "\n".join(paragraph.text for paragraph in document.paragraphs)

    def _clean_text(self, text: str) -> str:
        value = text.replace("\xa0", " ")
        value = value.replace("â€¢", "•").replace("Â·", "·")
        value = re.sub(r"[ \t]+", " ", value)
        value = re.sub(r"\n{3,}", "\n\n", value)
        return "\n".join(line.strip() for line in value.splitlines() if line.strip())

    def _sections(self, text: str) -> dict[str, list[str]]:
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        heading_lookup = {
            alias.lower(): section for section, aliases in SECTION_ALIASES.items() for alias in aliases
        }
        sections: dict[str, list[str]] = {"summary": []}
        current = "summary"
        for line in lines:
            normalized = line.lower().strip(":")
            if normalized in heading_lookup:
                current = heading_lookup[normalized]
                sections.setdefault(current, [])
                continue
            sections.setdefault(current, []).append(line)
        return sections

    def _extract_skills(self, text: str) -> list[str]:
        found: OrderedDict[str, None] = OrderedDict()
        lowered = text.lower()
        for skill in TECH_SKILLS:
            pattern = re.escape(skill.lower()).replace("\\ ", r"[\s-]+")
            if re.search(rf"(?<![a-z0-9]){pattern}(?![a-z0-9])", lowered):
                found[skill] = None
        return list(found.keys())

    def _extract_projects(self, text: str) -> list[dict[str, str]]:
        project_lines = [line.strip() for line in text.splitlines() if line.strip()]
        projects: list[dict[str, str]] = []
        current: dict[str, Any] | None = None
        project_start_pattern = re.compile(r"(self-project|university project|ai automation assistant|dual-llm|cardiotrack|redecorai)", re.IGNORECASE)
        stop_headings = {"fähigkeiten", "faehigkeiten", "sprachen", "abschlüsse und ausbildungen", "abschluesse und ausbildungen"}
        contact_pattern = re.compile(r"(@|linkedin\.com|github\.com|\+\d|^\d{8,}|wolfinger str)", re.IGNORECASE)
        for line in project_lines:
            clean = line.strip(" •-\t")
            if not clean:
                continue
            normalized = clean.lower().strip(":")
            if project_start_pattern.search(clean):
                if current:
                    self._append_project(projects, current)
                current = {"title": clean, "stack": "", "bullets": []}
                continue
            if current is None:
                continue
            if normalized in stop_headings or contact_pattern.search(clean):
                self._append_project(projects, current)
                current = None
                continue
            if clean.lower() in {"developer", "backend developer", "frontend developer"}:
                current["title"] = f"{current['title']} - {clean}"
                continue
            if any(separator in clean for separator in ("•", "·")) and not current.get("stack"):
                current["stack"] = clean
            else:
                current["bullets"].append(clean)
        if current:
            self._append_project(projects, current)
        return projects

    def _append_project(self, projects: list[dict[str, str]], current: dict[str, Any]) -> None:
        title = str(current.get("title", "")).strip()
        impact = " ".join(current.get("bullets", [])[:5]).strip()
        if title and (impact or current.get("stack")):
            projects.append(
                {
                    "title": title,
                    "stack": str(current.get("stack", "")).strip(),
                    "impact": impact,
                }
            )

    def _extract_education(self, education_lines: list[str]) -> list[str]:
        items: list[str] = []
        buffer: list[str] = []
        degree_markers = ("bsc", "b.sc", "b. eng", "biomaths", "health informatics", "building products")
        for line in education_lines:
            clean = line.strip(" •-\t")
            if not clean:
                continue
            if any(marker in clean.lower() for marker in degree_markers) and buffer:
                items.append(" - ".join(buffer))
                buffer = [clean]
            else:
                buffer.append(clean)
            if len(buffer) >= 4:
                items.append(" - ".join(buffer))
                buffer = []
        if buffer:
            items.append(" - ".join(buffer))
        return items

    def _extract_section_items(self, text: str, section_names: list[str]) -> list[str]:
        lines = [line.strip(" -•\t") for line in text.splitlines() if line.strip()]
        items: list[str] = []
        capture = False
        headings = {alias for aliases in SECTION_ALIASES.values() for alias in aliases}
        for line in lines:
            normalized = line.lower().strip(":")
            if normalized in section_names:
                capture = True
                continue
            if capture and normalized in headings:
                break
            if capture and ("self-project" in normalized or "university project" in normalized):
                break
            if capture:
                items.append(line)
        return items
