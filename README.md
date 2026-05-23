# Job Search Automation Lab

Portfolio-ready automation platform for students and freshers who want a cleaner way to manage internship and working-student job searches.

The project ingests job alerts from email/n8n and public sources, deduplicates postings, scores them against a candidate CV and preferences, and generates application-ready motivation letter drafts.

## Why This Project Exists

LinkedIn, Indeed, XING, StepStone, and Glassdoor often block backend fetching and do not provide simple personal job-feed APIs. Instead of brittle scraping, this project uses a reliable automation pattern:

1. Job alert emails arrive from job boards.
2. n8n extracts job payloads from those emails.
3. FastAPI imports, normalizes, and deduplicates them.
4. AI compares each job with the candidate CV and preferences.
5. The dashboard shows ranked jobs, skill gaps, application tracking, and motivation-letter drafts.

This makes the app a realistic automation project rather than a fragile scraper.

## Features

- Email alert ingestion through n8n inbound API
- Bulk import endpoint for multi-job alert emails
- Scheduled public-source collectors
- PostgreSQL job storage with duplicate prevention
- CV upload and structured resume extraction
- AI match scoring with OpenAI, Ollama, and heuristic fallback
- Student/fresher filters for internship, working-student, entry-level, Bavaria, skills, and source
- Motivation letter generation, translation, copy, and PDF download
- Application tracker with statuses
- Dashboard analytics and skill trend signals
- Dockerized FastAPI, PostgreSQL, Redis, and Next.js setup

## Tech Stack

- Backend: FastAPI, SQLAlchemy 2.0 async, PostgreSQL, Alembic
- Scheduler: APScheduler
- Frontend: Next.js, TypeScript, Tailwind CSS
- AI: OpenAI API, Ollama fallback, deterministic heuristic fallback
- Automation: n8n-compatible inbound API
- Notifications: Telegram and email foundations
- Deployment: Docker Compose

## Architecture

```text
Job board alerts
  -> Gmail / email inbox
  -> n8n workflow
  -> FastAPI inbound API
  -> PostgreSQL dedupe + normalized jobs
  -> AI matcher
  -> Dashboard + application kit
```

## Project Structure

```text
backend/
  app/
    api/              FastAPI routes and schemas
    ai/               AI scoring and motivation-letter generation
    collectors/       Public source adapters and email alert collector
    core/             Settings, security, logging
    db/               Async SQLAlchemy session/base
    models/           SQLAlchemy models
    notifications/    Telegram/email adapters
    repositories/     Database access layer
    services/         Business workflows and imports
  alembic/            Database migrations

frontend/
  components/         Reusable UI components
  lib/                API client, types, PDF helper
  pages/              Next.js pages

docs/
  n8n/                Example n8n workflow and extraction code
```

## Quick Start With Docker

Copy the backend environment template:

```powershell
Copy-Item backend/.env.example backend/.env
```

Start the stack:

```powershell
docker compose up --build
```

Open:

- Frontend: http://localhost:3000
- Backend API docs: http://localhost:8000/docs

For local frontend development on port `3001`:

```powershell
cd frontend
npm install
npm run dev:3001
```

## Environment Configuration

Real secrets belong only in `backend/.env`, which is ignored by Git.

`backend/.env.example` contains safe placeholders. Configure values like:

```env
JWT_SECRET_KEY=replace-with-a-long-random-local-secret
OPENAI_API_KEY=
AI_PROVIDER=auto
OPENAI_MODEL=gpt-4o-mini

INBOUND_IMPORT_ENABLED=true
INBOUND_IMPORT_TOKEN=replace-with-a-long-random-token
INBOUND_IMPORT_USER_EMAIL=your-app-login-email@example.com

SOURCE_SEARCH_QUERIES=Werkstudent,Praktikum,Data Analytics,Digital Health,Web Development
SOURCE_SEARCH_LOCATIONS=Bayern,Munich,Regensburg
```

Do not commit:

- `backend/.env`
- API keys
- Telegram tokens
- email app passwords
- database dumps
- generated build output

## n8n Inbound API

Single job:

```text
POST http://host.docker.internal:8000/api/v1/inbound/jobs
Header: X-Inbound-Token: replace-with-your-token
```

Bulk jobs:

```text
POST http://host.docker.internal:8000/api/v1/inbound/jobs/bulk
Header: X-Inbound-Token: replace-with-your-token
```

Example body:

```json
{
  "source": "linkedin_email_alert",
  "title": "Werkstudent Data Analytics",
  "company": "Example Health GmbH",
  "location": "Munich, Bavaria",
  "apply_url": "https://example.com/job",
  "candidate_urls": ["https://example.com/job"],
  "description": "Useful responsibilities, requirements, and role context from the alert or posting."
}
```

n8n templates:

```text
docs/n8n/job-alert-email-to-app.workflow.json
docs/n8n/extract-job-alerts-code.js
```

## Main Demo Flow

1. Register a user in the frontend.
2. Upload a CV in `Resume`.
3. Configure preferences for internship or working-student roles.
4. Import job alerts through n8n or use Browser Text Capture in `Job Inbox`.
5. Run `Score all`.
6. Review match scores, skill gaps, and summaries.
7. Generate a motivation letter and download it as PDF.
8. Track the application status.

## Browser Text Capture

For job boards that block backend access, open the job in your browser, copy the visible job ad text, and paste it into `Job Inbox`. The app extracts title, company, location, role context, scores it, and creates a motivation letter draft.

This is the intended fallback for LinkedIn and Indeed.

## Local Backend Development

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

## Local Frontend Development

```powershell
cd frontend
npm install
npm run dev:3001
```

## Useful API Endpoints

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/inbound/jobs`
- `POST /api/v1/inbound/jobs/bulk`
- `POST /api/v1/jobs/collect`
- `POST /api/v1/jobs/from-text`
- `POST /api/v1/jobs/score-existing`
- `GET /api/v1/jobs`
- `GET /api/v1/jobs/matches`
- `POST /api/v1/jobs/cover-letter`
- `POST /api/v1/resumes`
- `POST /api/v1/applications`
- `GET /api/v1/analytics`

## Portfolio Highlights

- Clear automation-first product scope
- Avoids unsafe credential handling and brittle scraping
- Demonstrates practical orchestration with n8n
- Uses a modular backend architecture with repository/service layers
- Includes AI-assisted scoring and document generation
- Provides real workflow value for students and freshers

