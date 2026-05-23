import { BookmarkPlus, BriefcaseBusiness, ChevronDown, ChevronUp, Copy, Download, ExternalLink, FilePenLine, Languages, MapPin, Search, ShieldAlert, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import type { JobMatch, MotivationLetterState } from "../lib/types";

export const LETTER_LANGUAGES = ["English", "German", "French", "Spanish", "Italian"];

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "apply link";
  }
}

function isLowQualityLink(url: string): boolean {
  return /subscriptions\.|imgping|unsubscribe|email\/open|pixel|tracking/i.test(url);
}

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

function originalSearchUrl(match: JobMatch): string {
  const query = encodeURIComponent(`${match.job.title} ${match.job.company} ${match.job.location ?? ""}`);
  return `https://www.google.com/search?q=${query}`;
}

export function JobCard({
  match,
  letter,
  onTrack,
  onCoverLetter,
  onLetterChange,
  onTranslateLetter,
  onCopyLetter,
  onDownloadLetter,
  isGeneratingLetter = false,
  isTranslatingLetter = false
}: {
  match: JobMatch;
  letter?: MotivationLetterState;
  onTrack: (jobId: string) => void;
  onCoverLetter: (matchId: string) => void;
  onLetterChange: (matchId: string, text: string) => void;
  onTranslateLetter: (matchId: string, language: string) => void;
  onCopyLetter: (matchId: string) => void;
  onDownloadLetter: (match: JobMatch) => void;
  isGeneratingLetter?: boolean;
  isTranslatingLetter?: boolean;
}) {
  const scoreColor =
    match.score >= 85 ? "border-moss bg-mint text-ink" : match.score >= 70 ? "border-gold bg-amber-100 text-amber-900" : "border-stone-200 bg-stone-100 text-stone-700";
  const applyHost = hostname(match.job.apply_url);
  const lowQualityLink = isLowQualityLink(match.job.apply_url);
  const posted = match.job.posted_at ? new Date(match.job.posted_at).toLocaleDateString() : "Date unknown";
  const [detailsOpen, setDetailsOpen] = useState(false);
  const applyUrl = normalizeExternalUrl(match.job.apply_url);
  const fullDescription = useMemo(() => cleanDescription(match.job.description), [match.job.description]);

  return (
    <article className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${scoreColor}`}>{match.score}/100 match</span>
            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600">{match.application_chance}% chance</span>
            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600">{match.job.source}</span>
          </div>
          <h2 className="mt-3 text-xl font-semibold leading-7 text-ink">{match.job.title}</h2>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm text-stone-600">
            <span className="inline-flex items-center gap-1.5">
              <BriefcaseBusiness className="h-4 w-4 text-moss" />
              {match.job.company}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-coral" />
              {match.job.location || "Location not listed"}
            </span>
            <span>{match.job.work_mode}</span>
            <span>{posted}</span>
            <span>{applyHost}</span>
          </div>
          {lowQualityLink && (
            <p className="mt-3 inline-flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              This looks like an email tracking link. Use the apply button carefully or import the original job ad.
            </p>
          )}
          <p className="mt-4 text-sm leading-6 text-stone-700">{match.summary || match.explanation}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end lg:pt-1">
          <button title="Track application" onClick={() => onTrack(match.job.id)} className="rounded-md border border-stone-300 bg-white p-2.5 text-stone-700 hover:bg-stone-100">
            <BookmarkPlus className="h-4 w-4" />
          </button>
          <button
            title={isGeneratingLetter ? "Generating motivation letter" : "Generate motivation letter"}
            onClick={() => onCoverLetter(match.id)}
            disabled={isGeneratingLetter}
            className="rounded-md border border-stone-300 bg-white p-2.5 text-stone-700 hover:bg-stone-100 disabled:cursor-wait disabled:bg-stone-100 disabled:text-stone-400"
          >
            <FilePenLine className="h-4 w-4" />
          </button>
          <a title={`Open apply link on ${applyHost}`} href={applyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white hover:bg-moss">
            <ExternalLink className="h-4 w-4" />
            Open
          </a>
          <a title="Search for original posting" href={originalSearchUrl(match)} target="_blank" rel="noreferrer" className="rounded-md border border-stone-300 bg-white p-2.5 text-stone-700 hover:bg-stone-100">
            <Search className="h-4 w-4" />
          </a>
        </div>
      </div>

      <div className="mt-5 grid gap-4 border-t border-stone-100 pt-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-400">Matching signals</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {match.matching_skills.slice(0, 10).map((skill) => (
              <span key={skill} className="rounded-md bg-mint px-2.5 py-1 text-xs font-medium text-ink">
                {skill}
              </span>
            ))}
            {match.matching_skills.length === 0 && <span className="text-sm text-stone-500">No skills extracted yet.</span>}
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-400">Skill gaps</p>
          <p className="mt-3 text-sm leading-6 text-stone-600">
            {match.missing_skills.length > 0 ? match.missing_skills.slice(0, 6).join(", ") : "No major gaps detected from the current job text."}
          </p>
        </div>
      </div>

      {isGeneratingLetter && (
        <p className="mt-5 inline-flex items-center gap-2 rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-600">
          <Sparkles className="h-4 w-4 text-coral" />
          Generating a polished draft from your CV and this job ad...
        </p>
      )}

      <section className="mt-5 rounded-md border border-stone-200 bg-stone-50">
        <button
          type="button"
          onClick={() => setDetailsOpen((open) => !open)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-ink hover:bg-stone-100"
        >
          <span>Full job posting</span>
          {detailsOpen ? <ChevronUp className="h-4 w-4 text-stone-500" /> : <ChevronDown className="h-4 w-4 text-stone-500" />}
        </button>
        {detailsOpen && (
          <div className="border-t border-stone-200 bg-white p-4">
            <div className="mb-4 flex flex-wrap gap-2">
              <a href={applyUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white hover:bg-moss">
                <ExternalLink className="h-4 w-4" />
                Open apply link
              </a>
              <a href={originalSearchUrl(match)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
                <Search className="h-4 w-4" />
                Find original ad
              </a>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-7 text-stone-700">
              {fullDescription || "No full description was stored for this job. Try opening the apply link or importing the original job ad text."}
            </p>
          </div>
        )}
      </section>

      {letter && (
        <section className="mt-5 rounded-md border border-stone-200 bg-stone-50 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="text-base font-semibold text-ink">Motivation letter draft</h3>
              <p className="mt-1 text-sm text-stone-600">Generated from your CV, extracted skills, and this posting. Language: {letter.language}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm text-stone-600">
                <Languages className="h-4 w-4" />
                <select
                  value={letter.language}
                  onChange={(event) => onTranslateLetter(match.id, event.target.value)}
                  disabled={isTranslatingLetter}
                  className="min-w-32 rounded-md border border-stone-300 bg-white px-2 py-2 text-sm text-ink"
                >
                  {LETTER_LANGUAGES.map((language) => (
                    <option key={language} value={language}>
                      {language}
                    </option>
                  ))}
                </select>
              </label>
              <button onClick={() => onCopyLetter(match.id)} className="rounded-md border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-100" title="Copy motivation letter">
                <Copy className="h-4 w-4" />
              </button>
              <button onClick={() => onDownloadLetter(match)} className="rounded-md border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-100" title="Download motivation letter PDF">
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>
          {isTranslatingLetter && <p className="mt-3 text-sm text-stone-600">Translating draft...</p>}
          <textarea className="mt-3 min-h-72 bg-white" value={letter.text} onChange={(event) => onLetterChange(match.id, event.target.value)} />
        </section>
      )}
    </article>
  );
}
