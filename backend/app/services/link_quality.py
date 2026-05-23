from __future__ import annotations

from html import unescape
from urllib.parse import parse_qs, unquote, urlparse, urlunparse

REDIRECT_QUERY_KEYS = (
    "url",
    "u",
    "target",
    "redirect",
    "redirect_url",
    "redirectUrl",
    "destination",
    "to",
    "continue",
    "adurl",
    "q",
)

LOW_QUALITY_MARKERS = (
    "unsubscribe",
    "privacy",
    "preferences",
    "settings",
    "email/open",
    "open?",
    "pixel",
    "imgping",
    "tracking",
)

JOB_PATH_MARKERS = (
    "/jobs/view",
    "/comm/jobs/view",
    "/viewjob",
    "/rc/clk",
    "/stellenangebote",
    "/job/",
    "/jobs/",
    "/stellen/",
    "/karriere/",
    "/career/",
    "/careers/",
)


def normalize_apply_url(url: str) -> str:
    value = unescape(url or "").strip().strip("<>").rstrip(").,;]")
    for _ in range(3):
        decoded = unquote(value)
        if decoded == value:
            break
        value = decoded
    return value


def unwrap_redirect_url(url: str) -> str:
    value = normalize_apply_url(url)
    parsed = urlparse(value)
    query = parse_qs(parsed.query)

    for key in REDIRECT_QUERY_KEYS:
        for candidate in query.get(key, []):
            candidate = normalize_apply_url(candidate)
            if candidate.startswith(("http://", "https://")):
                return unwrap_redirect_url(candidate)

    # Indeed sometimes hides the useful job id in a click URL. Canonicalizing
    # this makes duplicate detection and the apply button much cleaner.
    if "indeed." in parsed.netloc.lower() and "jk" in query:
        country_host = parsed.netloc.replace("subscriptions.", "www.")
        return urlunparse((parsed.scheme or "https", country_host, "/viewjob", "", f"jk={query['jk'][0]}", ""))

    return value


def link_quality_score(url: str) -> int:
    parsed = urlparse(url)
    lowered = url.lower()
    host = parsed.netloc.lower()
    path = parsed.path.lower()
    score = 10

    if parsed.scheme not in {"http", "https"} or not host:
        return -100
    if any(marker in lowered for marker in LOW_QUALITY_MARKERS):
        score -= 80
    if host.startswith("subscriptions.") or host.startswith("email."):
        score -= 40
    if any(path.endswith(ext) for ext in (".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg")):
        score -= 80
    if any(marker in path for marker in JOB_PATH_MARKERS):
        score += 70
    if "linkedin." in host and ("currentjobid=" in lowered or "/jobs/" in path):
        score += 50
    if "indeed." in host and ("jk=" in lowered or "viewjob" in path):
        score += 50
    if "stepstone." in host and ("job" in path or "stellen" in path):
        score += 50
    if "xing." in host and "jobs" in path:
        score += 50
    if len(url) > 900:
        score -= 10

    return score


def choose_best_apply_url(primary_url: str, candidate_urls: list[str] | None = None) -> str:
    candidates = [primary_url, *(candidate_urls or [])]
    cleaned = []
    seen = set()
    for candidate in candidates:
        value = unwrap_redirect_url(candidate)
        if not value.startswith(("http://", "https://")) or value in seen:
            continue
        seen.add(value)
        cleaned.append(value)

    if not cleaned:
        return normalize_apply_url(primary_url)

    return max(cleaned, key=link_quality_score)
