from __future__ import annotations

from fastapi import APIRouter

from app.api.routes import analytics, applications, auth, inbound, jobs, preferences, resumes, saved_searches

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(preferences.router, prefix="/preferences", tags=["preferences"])
api_router.include_router(resumes.router, prefix="/resumes", tags=["resumes"])
api_router.include_router(jobs.router, prefix="/jobs", tags=["jobs"])
api_router.include_router(saved_searches.router, prefix="/saved-searches", tags=["saved searches"])
api_router.include_router(applications.router, prefix="/applications", tags=["applications"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["analytics"])
api_router.include_router(inbound.router, prefix="/inbound", tags=["inbound"])
