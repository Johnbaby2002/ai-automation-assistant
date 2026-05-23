from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass

import httpx
from openai import AsyncOpenAI

from app.core.config import settings
from app.models import Job, Preference, Resume

logger = logging.getLogger(__name__)

TECH_KEYWORDS = {
    "python",
    "typescript",
    "javascript",
    "react",
    "next.js",
    "fastapi",
    "django",
    "sql",
    "postgresql",
    "aws",
    "azure",
    "gcp",
    "docker",
    "kubernetes",
    "terraform",
    "machine learning",
    "llm",
    "openai",
    "celery",
    "redis",
    "graphql",
    "node.js",
    "power bi",
    "excel",
    "tableau",
    "r",
    "automation",
    "api",
    "html",
    "css",
    "sql server",
    "etl",
    "data analytics",
    "data analysis",
    "health informatics",
    "medical informatics",
    "digital health",
    "ehealth",
}

STUDENT_ROLE_KEYWORDS = {
    "intern",
    "internship",
    "working student",
    "werkstudent",
    "werkstudentin",
    "praktikum",
    "praktikant",
    "praktikantin",
    "student assistant",
    "studentische hilfskraft",
    "thesis",
}

SENIORITY_BLOCKERS = {
    "senior",
    "staff",
    "principal",
    "lead",
    "head of",
    "manager",
    "director",
    "architect",
    "10+ years",
    "8+ years",
    "5+ years",
}

BAVARIA_KEYWORDS = {
    "bavaria",
    "bayern",
    "munich",
    "münchen",
    "nuremberg",
    "nürnberg",
    "erlangen",
    "augsburg",
    "regensburg",
    "würzburg",
    "wuerzburg",
    "ingolstadt",
    "freising",
    "garching",
}

HEALTH_INFORMATICS_KEYWORDS = {
    "health",
    "healthcare",
    "medical",
    "clinical",
    "hospital",
    "patient",
    "pharma",
    "biotech",
    "diagnostic",
    "digital health",
    "ehealth",
    "health informatics",
    "medical informatics",
    "hl7",
    "fhir",
    "ehr",
    "emr",
}


@dataclass(slots=True)
class MatchResult:
    score: int
    matching_skills: list[str]
    missing_skills: list[str]
    explanation: str
    application_chance: int
    summary: str
    cover_letter_draft: str | None = None
    rejection_prediction: str | None = None


class AiMatcher:
    def __init__(self) -> None:
        self.provider = settings.ai_provider.lower()
        self.client = AsyncOpenAI(api_key=settings.openai_api_key) if settings.openai_api_key else None

    async def score(self, job: Job, preference: Preference | None, resume: Resume | None) -> MatchResult:
        if self.provider in {"openai", "auto"} and self.client is not None:
            try:
                return await self._openai_score(job, preference, resume)
            except Exception as exc:
                logger.warning("OpenAI scoring failed, trying fallback: %s", exc)
        if self.provider in {"ollama", "auto"}:
            try:
                return await self._ollama_score(job, preference, resume)
            except Exception as exc:
                logger.warning("Ollama scoring failed, using heuristic fallback: %s", exc)
                return self._heuristic_score(job, preference, resume)
        return self._heuristic_score(job, preference, resume)

    async def generate_cover_letter(self, job: Job, preference: Preference | None, resume: Resume | None) -> str:
        prompt = self._cover_letter_payload(job, preference, resume)
        if self.provider in {"openai", "auto"} and self.client is not None:
            try:
                response = await self.client.chat.completions.create(
                    model=settings.openai_model,
                    messages=[
                        {"role": "system", "content": self._motivation_letter_instruction()},
                        {"role": "user", "content": json.dumps(prompt, ensure_ascii=False)},
                    ],
                    temperature=0.55,
                )
                draft = self._clean_generated_text(response.choices[0].message.content or "")
                return draft or self._fallback_cover_letter(job, preference, resume)
            except Exception as exc:
                logger.warning("OpenAI cover letter failed, trying fallback: %s", exc)
        if self.provider in {"ollama", "auto"}:
            try:
                draft = self._clean_generated_text(await self._ollama_cover_letter(prompt))
                return draft or self._fallback_cover_letter(job, preference, resume)
            except Exception as exc:
                logger.warning("Ollama cover letter failed, using fallback: %s", exc)
        return self._fallback_cover_letter(job, preference, resume)

    async def translate_text(self, text: str, target_language: str) -> str:
        language = target_language.strip()
        if language.lower() in {"", "original"}:
            return text
        prompt = (
            f"Translate the following motivation letter into {language}. "
            "Keep the same meaning, tone, paragraph structure, greeting, and closing. "
            "Do not add explanations, markdown, headings, or new facts. Return only the translated letter.\n\n"
            f"{text}"
        )
        if self.provider in {"openai", "auto"} and self.client is not None:
            try:
                response = await self.client.chat.completions.create(
                    model=settings.openai_model,
                    messages=[
                        {"role": "system", "content": "Translate motivation letters faithfully. Return only the translated letter."},
                        {"role": "user", "content": prompt},
                    ],
                    temperature=0.2,
                )
                return self._clean_generated_text(response.choices[0].message.content or "") or text
            except Exception as exc:
                logger.warning("OpenAI translation failed, trying fallback: %s", exc)
        if self.provider in {"ollama", "auto"}:
            try:
                async with httpx.AsyncClient(timeout=90) as client:
                    response = await client.post(
                        f"{settings.ollama_base_url.rstrip('/')}/api/generate",
                        json={
                            "model": settings.ollama_model,
                            "prompt": prompt,
                            "stream": False,
                            "options": {"temperature": 0.2, "num_predict": 1000},
                        },
                    )
                    response.raise_for_status()
                    return self._clean_generated_text(str(response.json().get("response") or "")) or text
            except Exception as exc:
                logger.warning("Ollama translation failed, returning original text: %s", exc)
                return text
        return text

    async def _ollama_score(self, job: Job, preference: Preference | None, resume: Resume | None) -> MatchResult:
        prompt = {
            "instruction": (
                "Score this job for the candidate. Return only valid JSON with keys: score, "
                "matching_skills, missing_skills, explanation, application_chance, summary, rejection_prediction."
            ),
            "job": self._job_payload(job),
            "preferences": self._preference_payload(preference),
            "resume": {
                "skills": resume.extracted_skills if resume else [],
                "technologies": resume.extracted_technologies if resume else [],
                "summary": self._resume_payload(resume).get("cv_excerpt", "") if resume else "",
            },
        }
        data = await self._ollama_json(prompt)
        return MatchResult(
            score=max(0, min(100, int(data.get("score", 0)))),
            matching_skills=list(data.get("matching_skills", []))[:20],
            missing_skills=list(data.get("missing_skills", []))[:20],
            explanation=str(data.get("explanation", "")),
            application_chance=max(0, min(100, int(data.get("application_chance", 50)))),
            summary=str(data.get("summary", "")),
            rejection_prediction=str(data.get("rejection_prediction", "")) or None,
        )

    async def _ollama_cover_letter(self, prompt: dict) -> str:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                f"{settings.ollama_base_url.rstrip('/')}/api/generate",
                json={
                    "model": settings.ollama_model,
                    "prompt": self._format_cover_letter_prompt(prompt),
                    "stream": False,
                    "options": {"temperature": 0.35, "num_predict": 900},
                },
            )
            response.raise_for_status()
            data = response.json()
            return str(data.get("response") or "")

    async def _ollama_json(self, prompt: dict) -> dict:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                f"{settings.ollama_base_url.rstrip('/')}/api/generate",
                json={
                    "model": settings.ollama_model,
                    "prompt": json.dumps(prompt),
                    "format": "json",
                    "stream": False,
                    "options": {"temperature": 0.2},
                },
            )
            response.raise_for_status()
            raw = str(response.json().get("response", "{}"))
        return json.loads(raw)

    async def _openai_score(self, job: Job, preference: Preference | None, resume: Resume | None) -> MatchResult:
        prompt = {
            "job": self._job_payload(job),
            "preferences": self._preference_payload(preference),
            "resume": {
                "skills": resume.extracted_skills if resume else [],
                "technologies": resume.extracted_technologies if resume else [],
                "summary": self._resume_payload(resume).get("cv_excerpt", "") if resume else "",
            },
        }
        response = await self.client.chat.completions.create(
            model=settings.openai_model,
            response_format={"type": "json_object"},
            messages=[
                {
                    "role": "system",
                    "content": (
                        "Score a job for a candidate. Return JSON keys: score, matching_skills, "
                        "missing_skills, explanation, application_chance, summary, rejection_prediction."
                    ),
                },
                {"role": "user", "content": json.dumps(prompt)},
            ],
            temperature=0.2,
        )
        data = json.loads(response.choices[0].message.content or "{}")
        return MatchResult(
            score=max(0, min(100, int(data.get("score", 0)))),
            matching_skills=list(data.get("matching_skills", []))[:20],
            missing_skills=list(data.get("missing_skills", []))[:20],
            explanation=str(data.get("explanation", "")),
            application_chance=max(0, min(100, int(data.get("application_chance", 50)))),
            summary=str(data.get("summary", "")),
            rejection_prediction=str(data.get("rejection_prediction", "")) or None,
        )

    def _heuristic_score(self, job: Job, preference: Preference | None, resume: Resume | None) -> MatchResult:
        text = f"{job.title} {job.company} {job.location or ''} {job.description}".lower()
        wanted_titles = [item.lower() for item in (preference.job_titles if preference else [])]
        wanted_skills = [item.lower() for item in (preference.skills if preference else [])]
        resume_skills = [item.lower() for item in (resume.extracted_skills if resume else [])]
        blacklist = [item.lower() for item in (preference.blacklist_keywords if preference else [])]
        preferred_companies = [item.lower() for item in (preference.preferred_companies if preference else [])]
        preferred_locations = [item.lower() for item in (preference.locations if preference else [])]
        preferred_work_modes = [item.value if hasattr(item, "value") else str(item) for item in (preference.work_modes if preference else [])]

        blocker_hits = [keyword for keyword in SENIORITY_BLOCKERS if keyword in text]
        if any(keyword in text for keyword in blacklist):
            return MatchResult(5, [], wanted_skills[:10], "Blacklisted keyword found.", 5, "Low relevance.")

        matching_skills = sorted({skill for skill in wanted_skills + resume_skills if skill and skill in text})
        detected_job_skills = sorted({keyword for keyword in TECH_KEYWORDS if keyword in text})
        missing_skills = [skill for skill in detected_job_skills if skill not in matching_skills]
        student_role = any(keyword in text for keyword in STUDENT_ROLE_KEYWORDS)
        student_preferred = any(keyword in " ".join(wanted_titles) for keyword in STUDENT_ROLE_KEYWORDS)
        bavaria_match = any(keyword in text for keyword in BAVARIA_KEYWORDS)
        health_match = any(keyword in text for keyword in HEALTH_INFORMATICS_KEYWORDS)

        score = 25
        if wanted_titles and any(title in job.title.lower() for title in wanted_titles):
            score += 25
        elif student_preferred and student_role:
            score += 30
        elif student_preferred and blocker_hits:
            score -= 25
        if matching_skills:
            denominator = max(1, len(set(wanted_skills + detected_job_skills)))
            score += min(30, int(40 * len(matching_skills) / denominator))
        if preferred_locations and job.location and any(location in job.location.lower() for location in preferred_locations):
            score += 10
        elif preferred_locations and any(location in {"bavaria", "bayern"} for location in preferred_locations) and bavaria_match:
            score += 15
        if preferred_work_modes and job.work_mode.value in preferred_work_modes:
            score += 10
        if preferred_companies and job.company.lower() in preferred_companies:
            score += 10
        if health_match:
            score += 10
        if blocker_hits:
            score -= min(35, 12 + len(blocker_hits) * 4)
        if preference and preference.salary_min and job.salary_min and job.salary_min >= preference.salary_min:
            score += 5

        score = max(0, min(100, score))
        chance = max(10, min(95, score - max(0, len(missing_skills) - len(matching_skills)) * 3))
        positives = []
        if student_role:
            positives.append("student-role wording")
        if bavaria_match:
            positives.append("Bavaria location signal")
        if health_match:
            positives.append("health/medical domain signal")
        if matching_skills:
            positives.append(f"{len(matching_skills)} matching skills")
        explanation = f"Matched {', '.join(positives) if positives else 'basic profile signals'} for {job.company}."
        if blocker_hits:
            explanation += f" Penalized seniority signals: {', '.join(blocker_hits[:4])}."
        summary = f"{job.title} at {job.company} is a {score}/100 match for your internship or working-student search."
        rejection_prediction = None if score >= 70 else "Potential risk: role may not be student-level, Bavaria-specific, or aligned with enough CV skills."
        return MatchResult(score, matching_skills, missing_skills[:12], explanation, chance, summary, None, rejection_prediction)

    def _fallback_cover_letter(self, job: Job, preference: Preference | None, resume: Resume | None) -> str:
        skills = ", ".join((resume.extracted_skills if resume else [])[:6])
        technologies = ", ".join((resume.extracted_technologies if resume else [])[:5])
        preferred_focus = ", ".join((preference.skills if preference else [])[:4])
        project = ""
        if resume and resume.extracted_experience:
            first = resume.extracted_experience[0]
            project = first.get("title") or first.get("text") or ""
        evidence = skills or technologies or preferred_focus or "health informatics, data analytics, automation, and web development"
        return (
            f"Dear {job.company} team,\n\n"
            f"I am applying for the {job.title} position because it connects strongly with my interest in practical "
            "health informatics work, data-driven problem solving, automation, and software development. The role "
            "stood out to me because the job description points to responsibilities where careful analysis, reliable "
            "implementation, and a willingness to learn quickly are valuable.\n\n"
            f"My background gives me a foundation in {evidence}. {f'One relevant example is {project}, which helped me practise building useful technical solutions. ' if project else ''}"
            "I am especially motivated by opportunities where I "
            "can turn technical knowledge into useful support for real teams, whether that means preparing data, "
            "improving workflows, building small tools, or helping maintain clear and dependable digital processes.\n\n"
            "As a student, I would bring curiosity, structure, and a hands-on attitude. I am comfortable learning new "
            "systems, asking precise questions, and contributing carefully while continuing to develop my technical "
            "and domain knowledge.\n\n"
            f"I would be glad to discuss how I can support {job.company} in this role.\n\n"
            "Kind regards,"
        )

    def _preference_payload(self, preference: Preference | None) -> dict:
        if preference is None:
            return {}
        return {
            "job_titles": preference.job_titles,
            "skills": preference.skills,
            "locations": preference.locations,
            "work_modes": preference.work_modes,
            "salary_min": preference.salary_min,
            "industries": preference.industries,
            "experience_level": preference.experience_level,
            "preferred_languages": preference.preferred_languages,
            "blacklist_keywords": preference.blacklist_keywords,
            "preferred_companies": preference.preferred_companies,
        }

    def _job_payload(self, job: Job) -> dict:
        return {
            "title": job.title,
            "company": job.company,
            "location": job.location,
            "work_mode": job.work_mode.value,
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "description": job.description[:8000],
            "apply_url": job.apply_url,
        }

    def _cover_letter_payload(self, job: Job, preference: Preference | None, resume: Resume | None) -> dict:
        resume_payload = self._resume_payload(resume)
        return {
            "task": "Generate a final editable motivation letter draft, not analysis.",
            "quality_requirements": [
                "Use maximum relevant information from the CV, especially projects, tools, education, and domain focus.",
                "Connect 3-5 CV facts to 2-4 concrete requirements or responsibilities from the job ad.",
                "Make it human and natural, not corporate filler.",
                "Avoid generic claims like 'I am a perfect fit' or 'esteemed company'.",
                "Do not invent work experience, grades, certifications, companies, or language fluency.",
                "Keep the tone sincere, motivated, student-appropriate, and suitable for Germany/Bavaria.",
                "Prefer English unless the job ad is clearly German; if German, write polished German.",
                "Keep it between 280 and 430 words.",
            ],
            "job": self._job_payload(job),
            "preferences": self._preference_payload(preference),
            "resume": resume_payload,
            "output_format": (
                "Return only the letter text with greeting, 4-5 concise body paragraphs, and closing. "
                "Do not include bullet points, explanations, placeholders, or markdown."
            ),
        }

    def _resume_payload(self, resume: Resume | None) -> dict:
        if resume is None:
            return {
                "skills": [],
                "technologies": [],
                "education": [],
                "projects_and_experience": [],
                "cv_excerpt": "",
            }
        return {
            "skills": resume.extracted_skills,
            "technologies": resume.extracted_technologies,
            "education": resume.extracted_education,
            "projects_and_experience": resume.extracted_experience,
            "cv_excerpt": resume.raw_text[:12000],
        }

    def _format_cover_letter_prompt(self, payload: dict) -> str:
        job = payload["job"]
        resume = payload["resume"]
        preferences = payload["preferences"]
        skills = ", ".join(resume.get("skills", [])[:12]) or "not extracted"
        technologies = ", ".join(resume.get("technologies", [])[:12]) or "not extracted"
        education = "; ".join(resume.get("education", [])[:5]) or "not extracted"
        preferred_focus = ", ".join(preferences.get("skills", [])[:10]) or "not configured"
        projects = "\n".join(
            f"- {item.get('title') or item.get('text', '')}: {item.get('stack', '')} {item.get('impact', '')}".strip()
            for item in resume.get("projects_and_experience", [])[:6]
        ) or "not extracted"
        return f"""
Write one polished motivation letter for this exact application.

Hard rules:
- Start exactly with: Dear {job["company"]} team,
- Write as the candidate applying to the company. Do not address the candidate by name.
- No markdown, no headings, no bullet points, no labels, no explanation.
- Do not invent experience, employers, grades, certifications, or language fluency.
- Use as much relevant CV evidence as possible without sounding like a CV copy-paste.
- Mention the job title and 3-5 concrete fit points from the job ad.
- Tone: sincere, specific, human, student-appropriate, suitable for Germany/Bavaria.
- Length: 280-430 words.
- End with: Kind regards,

Job:
Title: {job["title"]}
Company: {job["company"]}
Location: {job.get("location") or "Not listed"}
Description:
{job["description"][:5000]}

Candidate profile:
Preferred focus: {preferred_focus}
Extracted skills: {skills}
Extracted technologies: {technologies}
Education: {education}
Projects and experience:
{projects}
CV excerpt:
{resume.get("cv_excerpt", "")[:7000]}

Return only the final letter text.
""".strip()

    def _clean_generated_text(self, text: str) -> str:
        cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL | re.IGNORECASE)
        cleaned = re.sub(r"^\s*(Here is|Here's).*?:\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"^\s*\**\s*(Response|Draft|Motivation Letter|Cover Letter)\s*:?\s*\**\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"^\s*\**\s*(Greeting|Introduction|Project Experience|Relevant Experience|Closing)\s*:?\s*\**\s*$", "", cleaned, flags=re.IGNORECASE | re.MULTILINE)
        cleaned = cleaned.replace("**", "")
        return cleaned.strip()

    def _motivation_letter_instruction(self) -> str:
        return (
            "You are a precise career-writing assistant for internship and working-student applications in Germany. "
            "Write a polished, human motivation letter that is specific to the job ad and faithful to the candidate CV. "
            "Use the CV generously: projects, technologies, education, health informatics focus, and practical outcomes. "
            "Never invent qualifications. Make the fit concrete, humble, warm, and credible. Return only the letter."
        )


def extract_keywords(text: str) -> list[str]:
    lowered = text.lower()
    found = {keyword for keyword in TECH_KEYWORDS if keyword in lowered}
    tokens = re.findall(r"\b[A-Za-z][A-Za-z+#.]{2,}\b", text)
    common = {"and", "the", "for", "with", "from", "that", "this", "will", "your"}
    found.update(token.lower() for token in tokens if token.lower() not in common and token[:1].isupper())
    return sorted(found)[:40]
