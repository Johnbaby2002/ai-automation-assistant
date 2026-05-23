import { BriefcaseBusiness, ClipboardPaste, Import, ListFilter, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthGate } from "../components/AuthGate";
import { EmptyState } from "../components/EmptyState";
import { JobCard } from "../components/JobCard";
import { JobListingCard } from "../components/JobListingCard";
import { Layout } from "../components/Layout";
import { PageHeader } from "../components/PageHeader";
import { api } from "../lib/api";
import { downloadMotivationLetterPdf } from "../lib/pdf";
import type { Job, JobMatch, ManualJobInput, MotivationLetterState } from "../lib/types";

type ViewMode = "matches" | "all" | "email" | "sources";
type RoleFilter = "all" | "internship" | "working_student" | "entry";

const roleFilters: Array<{ id: RoleFilter; label: string; terms: string[] }> = [
  { id: "all", label: "All roles", terms: [] },
  { id: "internship", label: "Internship", terms: ["internship", "praktikum", "praktikant", "intern "] },
  { id: "working_student", label: "Working student", terms: ["werkstudent", "working student", "studentische hilfskraft"] },
  { id: "entry", label: "Entry level", terms: ["junior", "entry", "trainee", "graduate", "abschlussarbeit"] }
];

const quickKeywords = ["Werkstudent", "Praktikum", "Health Informatics", "Data Analytics", "Automation", "Web Development", "Python", "SQL"];
const quickLocations = ["Bayern", "Munich", "Regensburg", "Nuremberg", "Augsburg", "Ingolstadt", "Remote"];

function textForJob(job: Job, match?: JobMatch): string {
  return [
    job.title,
    job.company,
    job.location ?? "",
    job.source,
    job.work_mode,
    job.description,
    match?.summary ?? "",
    match?.explanation ?? "",
    ...(match?.matching_skills ?? []),
    ...(match?.missing_skills ?? [])
  ]
    .join(" ")
    .toLowerCase();
}

function sourceIsEmail(source: string): boolean {
  return /email|n8n|inbound|linkedin|indeed|xing|stepstone|glassdoor/i.test(source);
}

export default function JobsPage() {
  const [matches, setMatches] = useState<JobMatch[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [view, setView] = useState<ViewMode>("all");
  const [role, setRole] = useState<RoleFilter>("all");
  const [minScore, setMinScore] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [source, setSource] = useState("all");
  const [location, setLocation] = useState("");
  const [sortBy, setSortBy] = useState("score");
  const [message, setMessage] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [rawJobText, setRawJobText] = useState("");
  const [isImportingText, setIsImportingText] = useState(false);
  const [letters, setLetters] = useState<Record<string, MotivationLetterState>>({});
  const [generatingMatchId, setGeneratingMatchId] = useState<string | null>(null);
  const [translatingMatchId, setTranslatingMatchId] = useState<string | null>(null);
  const [manualJob, setManualJob] = useState<ManualJobInput>({
    title: "",
    company: "",
    location: "Bavaria",
    apply_url: "",
    description: ""
  });

  const loadJobs = useCallback(async () => {
    try {
      const [nextJobs, nextMatches] = await Promise.all([api.jobs(500), api.matches(minScore, 500)]);
      setJobs(nextJobs);
      setMatches(nextMatches);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load jobs.");
    }
  }, [minScore]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const matchByJobId = useMemo(() => new Map(matches.map((match) => [match.job.id, match])), [matches]);
  const sources = useMemo(() => Array.from(new Set([...jobs.map((job) => job.source), ...matches.map((match) => match.job.source)])).sort(), [jobs, matches]);

  const visibleJobs = useMemo(() => {
    const keywordTerms = keyword
      .toLowerCase()
      .split(",")
      .map((term) => term.trim())
      .filter(Boolean);
    const locationTerm = location.toLowerCase().trim();
    const roleConfig = roleFilters.find((item) => item.id === role) ?? roleFilters[0];

    return jobs
      .filter((job) => {
        const match = matchByJobId.get(job.id);
        const haystack = textForJob(job, match);
        const roleMatch = roleConfig.terms.length === 0 || roleConfig.terms.some((term) => haystack.includes(term));
        const keywordMatch = keywordTerms.length === 0 || keywordTerms.every((term) => haystack.includes(term));
        const sourceMatch = source === "all" || job.source === source;
        const locationMatch = !locationTerm || (job.location ?? "").toLowerCase().includes(locationTerm) || haystack.includes(locationTerm);
        const viewMatch =
          view === "all" ||
          (view === "matches" && Boolean(match)) ||
          (view === "email" && sourceIsEmail(job.source)) ||
          (view === "sources" && !sourceIsEmail(job.source) && job.source !== "manual");
        return roleMatch && keywordMatch && sourceMatch && locationMatch && viewMatch;
      })
      .sort((a, b) => {
        const matchA = matchByJobId.get(a.id);
        const matchB = matchByJobId.get(b.id);
        switch (sortBy) {
          case "date":
            return new Date(b.posted_at ?? b.created_at).getTime() - new Date(a.posted_at ?? a.created_at).getTime();
          case "title":
            return a.title.localeCompare(b.title);
          case "company":
            return a.company.localeCompare(b.company);
          case "chance":
            return (matchB?.application_chance ?? -1) - (matchA?.application_chance ?? -1);
          default:
            return (matchB?.score ?? -1) - (matchA?.score ?? -1);
        }
      });
  }, [jobs, keyword, location, matchByJobId, role, sortBy, source, view]);

  const sourceCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of jobs) counts.set(job.source, (counts.get(job.source) ?? 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [jobs]);

  async function track(jobId: string) {
    try {
      await api.saveApplication(jobId, "wishlist");
      setMessage("Saved to application tracker.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save application.");
    }
  }

  async function scoreAllJobs() {
    setMessage("Scoring all collected jobs against your CV and preferences...");
    try {
      const result = await api.scoreExisting();
      await loadJobs();
      setMessage(`Scored ${result.matched} jobs. Unscored email/source jobs should now appear with AI match data if enough text exists.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not score jobs.");
    }
  }

  async function generateCoverLetter(matchId: string) {
    const match = matches.find((item) => item.id === matchId);
    try {
      setGeneratingMatchId(matchId);
      setMessage(`Generating motivation letter${match ? ` for ${match.job.title}` : ""} from your CV and the job ad...`);
      const response = await api.coverLetter(matchId, "English");
      setLetters((current) => ({ ...current, [matchId]: { text: response.cover_letter, language: "English" } }));
      setMessage("Motivation letter draft ready.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not generate the motivation letter.");
    } finally {
      setGeneratingMatchId(null);
    }
  }

  function updateLetter(matchId: string, text: string) {
    setLetters((current) => ({
      ...current,
      [matchId]: { text, language: current[matchId]?.language || "English" }
    }));
  }

  async function translateLetter(matchId: string, language: string) {
    const letter = letters[matchId];
    if (!letter) return;
    try {
      setTranslatingMatchId(matchId);
      setMessage(`Translating motivation letter to ${language}...`);
      const response = await api.translateCoverLetter(letter.text, language);
      setLetters((current) => ({ ...current, [matchId]: { text: response.text, language: response.language } }));
      setMessage(`Translated motivation letter to ${language}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not translate the motivation letter.");
    } finally {
      setTranslatingMatchId(null);
    }
  }

  async function copyLetter(matchId: string) {
    const letter = letters[matchId];
    if (!letter) return;
    await navigator.clipboard.writeText(letter.text);
    setMessage("Motivation letter copied.");
  }

  function downloadLetter(match: JobMatch) {
    const letter = letters[match.id];
    if (!letter) return;
    downloadMotivationLetterPdf(match, letter.text, letter.language);
  }

  async function importJobAd() {
    setMessage("Importing and scoring pasted job ad...");
    try {
      const imported = await api.importManualJob(manualJob);
      await loadJobs();
      setMessage(`Imported ${imported.job.title} at ${imported.job.company}. Match score: ${imported.score}/100.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not import this job.");
    }
  }

  async function importJobTextAndDraft() {
    if (rawJobText.trim().length < 80) return;
    try {
      setIsImportingText(true);
      setMessage("Extracting job details from copied text, scoring it, then generating your motivation letter...");
      const imported = await api.importJobText({ raw_text: rawJobText.trim(), apply_url: jobUrl.trim() || null });
      const letter = await api.coverLetter(imported.id, "English");
      setLetters((current) => ({ ...current, [imported.id]: { text: letter.cover_letter, language: "English" } }));
      setView("matches");
      setRole("all");
      setMinScore(0);
      setKeyword("");
      setLocation("");
      await loadJobs();
      setMatches((current) => [imported, ...current.filter((match) => match.id !== imported.id)]);
      setJobs((current) => [imported.job, ...current.filter((job) => job.id !== imported.job.id)]);
      setMessage(`Captured ${imported.job.title} at ${imported.job.company}. Motivation letter draft is ready under the job card.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not capture this job text.");
    } finally {
      setIsImportingText(false);
    }
  }

  return (
    <AuthGate>
      <Layout>
        <PageHeader
          title="Job Inbox"
          eyebrow="Automation output"
          icon={BriefcaseBusiness}
          description="Review jobs imported by n8n email alerts, scheduled collectors, and browser text capture. Filter for internships, working-student roles, Bavaria locations, and skill fit."
          actions={
            <>
              <button onClick={loadJobs} className="inline-flex items-center gap-2 rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
              <button onClick={scoreAllJobs} className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
                <Sparkles className="h-4 w-4" />
                Score all
              </button>
            </>
          }
        />

        <section className="mt-6 rounded-md border border-stone-200 bg-white p-5 shadow-soft">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-ink text-white">
                <ClipboardPaste className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-ink">Browser Text Capture</h2>
                <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
                  This is the reliable fallback for blocked job boards. Copy the visible job ad text from LinkedIn, Indeed, XING, StepStone, or a company page, paste it here, and the automation pipeline will extract, score, store, and draft.
                </p>
              </div>
            </div>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_280px]">
            <textarea
              value={rawJobText}
              onChange={(event) => setRawJobText(event.target.value)}
              className="min-h-56"
              placeholder="Open the job in your browser, select the posting text, copy, and paste it here. Include responsibilities, requirements, company, and location if visible."
            />
            <div className="rounded-md border border-stone-200 bg-stone-50 p-4">
              <label className="text-sm font-medium text-stone-600">
                Optional apply URL
                <input className="mt-1" value={jobUrl} onChange={(event) => setJobUrl(event.target.value)} placeholder="https://..." />
              </label>
              <button
                onClick={importJobTextAndDraft}
                disabled={rawJobText.trim().length < 80 || isImportingText}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss disabled:cursor-wait disabled:bg-stone-300"
              >
                <Wand2 className="h-4 w-4" />
                {isImportingText ? "Creating draft..." : "Capture and draft"}
              </button>
              <p className="mt-3 text-xs leading-5 text-stone-500">
                Extracts title, company, location, scores CV fit, and generates the letter. Link scraping is intentionally not the primary path.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-md border border-stone-200 bg-white p-5 shadow-soft">
          <div className="grid gap-3 md:grid-cols-4">
            {[
              { id: "all", label: "All jobs", count: jobs.length },
              { id: "matches", label: "AI ranked", count: matches.length },
              { id: "email", label: "Email alerts", count: jobs.filter((job) => sourceIsEmail(job.source)).length },
              { id: "sources", label: "Source collectors", count: jobs.filter((job) => !sourceIsEmail(job.source) && job.source !== "manual").length }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setView(item.id as ViewMode)}
                className={`rounded-md border px-4 py-3 text-left ${view === item.id ? "border-ink bg-ink text-white" : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"}`}
              >
                <span className="text-sm font-semibold">{item.label}</span>
                <span className="mt-1 block text-2xl font-semibold">{item.count}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="sticky top-0 z-10 mt-6 rounded-md border border-stone-200 bg-white/95 p-5 shadow-soft md:top-4">
          <div className="flex items-center gap-2">
            <ListFilter className="h-5 w-5 text-moss" />
            <h2 className="text-lg font-semibold text-ink">Interactive search</h2>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-[1.5fr_1fr_1fr_220px]">
            <label className="text-sm font-medium text-stone-600">
              Keywords
              <input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="data analytics, automation, python" />
            </label>
            <label className="text-sm font-medium text-stone-600">
              Location
              <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Bavaria, Munich, Regensburg" />
            </label>
            <label className="text-sm font-medium text-stone-600">
              Source
              <select value={source} onChange={(event) => setSource(event.target.value)}>
                <option value="all">All sources</option>
                {sources.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-stone-600">
              Sort
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="score">Best match</option>
                <option value="chance">Application chance</option>
                <option value="date">Newest posted</option>
                <option value="company">Company</option>
                <option value="title">Title</option>
              </select>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {roleFilters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRole(item.id)}
                className={`rounded-md px-3 py-2 text-sm font-semibold ${role === item.id ? "bg-mint text-ink" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-stone-600">
            {quickKeywords.map((term) => (
              <button key={term} type="button" onClick={() => setKeyword((current) => (current ? `${current}, ${term}` : term))} className="rounded-md bg-stone-100 px-2.5 py-1 hover:bg-mint hover:text-ink">
                {term}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium text-stone-600">
            {quickLocations.map((term) => (
              <button key={term} type="button" onClick={() => setLocation(term)} className="rounded-md bg-stone-100 px-2.5 py-1 hover:bg-mint hover:text-ink">
                {term}
              </button>
            ))}
            {(keyword || location || role !== "all" || source !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setKeyword("");
                  setLocation("");
                  setRole("all");
                  setSource("all");
                }}
                className="rounded-md bg-ink px-2.5 py-1 text-white hover:bg-moss"
              >
                Clear filters
              </button>
            )}
          </div>

          <label className="mt-4 block text-sm font-medium text-stone-600">
            Minimum AI score: <span className="font-semibold text-ink">{minScore}</span>
            <input type="range" min="0" max="100" value={minScore} onChange={(event) => setMinScore(Number(event.target.value))} className="mt-2" />
          </label>
        </section>

        <section className="mt-6 rounded-md border border-stone-200 bg-white p-5 shadow-soft">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-mint text-moss">
              <Import className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-ink">Paste a LinkedIn, Indeed, Glassdoor, StepStone, or XING job ad</h2>
              <p className="mt-1 text-sm leading-6 text-stone-600">
                Use this when an alert email only contains a short teaser. Paste the real job text to make matching and motivation letters stronger.
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <input value={manualJob.title} onChange={(event) => setManualJob({ ...manualJob, title: event.target.value })} placeholder="Job title" />
            <input value={manualJob.company} onChange={(event) => setManualJob({ ...manualJob, company: event.target.value })} placeholder="Company" />
            <input value={manualJob.location} onChange={(event) => setManualJob({ ...manualJob, location: event.target.value })} placeholder="Location" />
            <input value={manualJob.apply_url} onChange={(event) => setManualJob({ ...manualJob, apply_url: event.target.value })} placeholder="Apply URL" />
          </div>
          <textarea className="mt-3 min-h-44" value={manualJob.description} onChange={(event) => setManualJob({ ...manualJob, description: event.target.value })} placeholder="Paste the full job description here" />
          <button
            onClick={importJobAd}
            disabled={!manualJob.title || !manualJob.company || !manualJob.apply_url || manualJob.description.length < 30}
            className="mt-3 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            <Sparkles className="h-4 w-4" />
            Import and score
          </button>
        </section>

        {message && <p className="mt-4 rounded-md border border-mint bg-white px-4 py-3 text-sm font-medium text-moss shadow-soft">{message}</p>}

        <section className="mt-6 grid gap-3 md:grid-cols-4">
          {sourceCounts.slice(0, 8).map(([name, count]) => (
            <button key={name} onClick={() => setSource(name)} className="rounded-md border border-stone-200 bg-white p-3 text-left shadow-soft hover:border-moss">
              <span className="block truncate text-sm font-semibold text-ink">{name}</span>
              <span className="mt-1 block text-sm text-stone-500">{count} jobs</span>
            </button>
          ))}
        </section>

        <div className="mt-6 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">{visibleJobs.length} visible jobs</h2>
          <p className="text-sm text-stone-500">Filtered from {jobs.length} collected jobs and {matches.length} AI matches.</p>
        </div>

        <div className="mt-6 space-y-4">
          {visibleJobs.length === 0 && (
            <EmptyState
              icon={BriefcaseBusiness}
              title="No jobs match this filter"
              description="Try All jobs, clear keyword filters, choose Internship or Working student, or run Score all after importing new alerts."
            />
          )}
          {visibleJobs.map((job) => {
            const match = matchByJobId.get(job.id);
            return match ? (
              <JobCard
                key={job.id}
                match={match}
                letter={letters[match.id]}
                onTrack={track}
                onCoverLetter={generateCoverLetter}
                onLetterChange={updateLetter}
                onTranslateLetter={translateLetter}
                onCopyLetter={copyLetter}
                onDownloadLetter={downloadLetter}
                isGeneratingLetter={generatingMatchId === match.id}
                isTranslatingLetter={translatingMatchId === match.id}
              />
            ) : (
              <JobListingCard key={job.id} job={job} onTrack={track} onScoreAll={scoreAllJobs} />
            );
          })}
        </div>
      </Layout>
    </AuthGate>
  );
}
