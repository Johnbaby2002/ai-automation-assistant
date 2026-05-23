from __future__ import annotations

from functools import lru_cache
from typing import Annotated

from pydantic import AnyHttpUrl, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic_settings import NoDecode


class Settings(BaseSettings):
    app_name: str = "Job Search Automation Lab"
    environment: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    backend_cors_origins: Annotated[list[str], NoDecode] = Field(default_factory=lambda: ["http://localhost:3000"])

    database_url: str
    redis_url: str = "redis://localhost:6379/0"

    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7

    openai_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"
    ai_provider: str = "heuristic"
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "llama3.1:8b"
    ai_match_threshold: int = 75

    telegram_bot_token: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    email_from: str | None = None

    collection_interval_minutes: int = 30
    arbeitnow_enabled: bool = True
    source_search_queries: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: [
            "Werkstudent",
            "Praktikum",
            "Data Analytics",
            "Digital Health",
            "Web Development",
        ]
    )
    source_search_locations: Annotated[list[str], NoDecode] = Field(default_factory=lambda: ["Bayern", "München", "Regensburg"])
    greenhouse_boards: Annotated[list[str], NoDecode] = Field(default_factory=list)
    lever_companies: Annotated[list[str], NoDecode] = Field(default_factory=list)
    rss_feeds: Annotated[list[str], NoDecode] = Field(default_factory=list)
    company_career_pages: Annotated[list[str], NoDecode] = Field(default_factory=list)
    adzuna_enabled: bool = False
    adzuna_app_id: str | None = None
    adzuna_app_key: str | None = None
    adzuna_country: str = "de"
    jooble_enabled: bool = False
    jooble_api_key: str | None = None
    google_search_enabled: bool = False
    google_search_api_key: str | None = None
    google_search_cx: str | None = None
    google_search_sites: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: [
            "linkedin.com/jobs",
            "de.indeed.com",
            "stepstone.de",
            "xing.com/jobs",
            "glassdoor.de",
            "arbeitsagentur.de/jobsuche",
        ]
    )
    arbeitsagentur_enabled: bool = True
    arbeitsagentur_api_key: str = "jobboerse-jobsuche"
    remotive_enabled: bool = True
    email_alerts_enabled: bool = False
    email_alert_imap_host: str | None = None
    email_alert_imap_port: int = 993
    email_alert_imap_username: str | None = None
    email_alert_imap_password: str | None = None
    email_alert_imap_folder: str = "INBOX"
    email_alert_max_messages: int = 50
    email_alert_sender_keywords: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["linkedin", "indeed", "stepstone", "xing"]
    )
    email_alert_subject_keywords: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["job", "jobs", "stellen", "stellenangebote", "alert"]
    )
    email_alert_link_domains: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["linkedin.", "indeed.", "stepstone.", "xing."]
    )
    inbound_import_enabled: bool = False
    inbound_import_token: str | None = None
    inbound_import_user_email: str | None = None

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @field_validator(
        "backend_cors_origins",
        "greenhouse_boards",
        "lever_companies",
        "rss_feeds",
        "source_search_queries",
        "source_search_locations",
        "company_career_pages",
        "google_search_sites",
        "email_alert_sender_keywords",
        "email_alert_subject_keywords",
        "email_alert_link_domains",
        mode="before",
    )
    @classmethod
    def split_csv(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]


settings = get_settings()
