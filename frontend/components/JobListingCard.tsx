import { BookmarkPlus, BriefcaseBusiness, ChevronDown, ChevronUp, ExternalLink, MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { Job } from "../lib/types";

function normalizeExternalUrl(url: string): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `https://${url}`;
}

function cleanDescription(value: string): string {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, "\"")
    .replace(/\s{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function hostname(url: string): string {
  try {
    return new URL(normalizeExternalUrl(url)).hostname.replace(/^www\./, "");
  } catch {
    return "apply link";
  }
}

function originalSearchUrl(job: Job): string {
  const query = encodeURIComponent(`${job.title} ${job.company} ${job.location ?? ""}`);
  return `https://www.google.com/search?q=${query}`;
}

export function JobListingCard({ job, onTrack, onScoreAll }: { job: Job; onTrack: (jobId: string) => void; onScoreAll: () => void }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const applyUrl = normalizeExternalUrl(job.apply_url);
  const fullDescription = useMemo(() => cleanDescription(job.description), [job.description]);
  const posted = job.posted_at ? new Date(job.posted_at).toLocaleDateString() : "Date unknown";

  return (
    <article className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600">{job.source}</span>
            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600">{job.work_mode}</span>
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">Needs AI score</span>
          </div>
          <h2 className="mt-3 text-xl font-semibold leading-7 text-ink">{job.title}</h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-stone-600">
            <span className="inline-flex items-center gap-1.5">
              <BriefcaseBusiness className="h-4 w-4 text-moss" />
              {job.company}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-coral" />
              {job.location || "Location not listed"}
            </span>
            <span>{posted}</span>
            <span>{hostname(job.apply_url)}</span>
          </div>
          <p className="mt-4 line-clamp-3 text-sm leading-6 text-stone-700">{fullDescription || "No description stored for this job."}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end lg:pt-1">
          <button title="Track application" onClick={() => onTrack(job.id)} className="rounded-md border border-stone-300 bg-white p-2.5 text-stone-700 hover:bg-stone-100">
            <BookmarkPlus className="h-4 w-4" />
          </button>
          <button onClick={onScoreAll} className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
            Score
          </button>
          <a href={applyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white hover:bg-moss">
            <ExternalLink className="h-4 w-4" />
            Open
          </a>
          <a title="Search for original posting" href={originalSearchUrl(job)} target="_blank" rel="noreferrer" className="rounded-md border border-stone-300 bg-white p-2.5 text-stone-700 hover:bg-stone-100">
            <Search className="h-4 w-4" />
          </a>
        </div>
      </div>
      <section className="mt-5 rounded-md border border-stone-200 bg-stone-50">
        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-ink hover:bg-stone-100"
        >
          <span>Full job posting</span>
          {detailsOpen ? <ChevronUp className="h-4 w-4 text-stone-500" /> : <ChevronDown className="h-4 w-4 text-stone-500" />}
        </button>
        {detailsOpen && <p className="whitespace-pre-wrap border-t border-stone-200 bg-white p-4 text-sm leading-7 text-stone-700">{fullDescription || "No full description was stored for this job."}</p>}
      </section>
    </article>
  );
}
