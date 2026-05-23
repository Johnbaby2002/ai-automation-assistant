import { BriefcaseBusiness, ChartSpline, ClipboardCheck, RefreshCw, Search, Sparkles, Upload, Wand2, Workflow } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthGate } from "../components/AuthGate";
import { EmptyState } from "../components/EmptyState";
import { JobCard } from "../components/JobCard";
import { Layout } from "../components/Layout";
import { MetricCard } from "../components/MetricCard";
import { PageHeader } from "../components/PageHeader";
import { api } from "../lib/api";
import { downloadMotivationLetterPdf } from "../lib/pdf";
import type { Analytics, JobMatch, MotivationLetterState } from "../lib/types";

export default function DashboardPage() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [matches, setMatches] = useState<JobMatch[]>([]);
  const [status, setStatus] = useState("");
  const [letters, setLetters] = useState<Record<string, MotivationLetterState>>({});
  const [generatingMatchId, setGeneratingMatchId] = useState<string | null>(null);
  const [translatingMatchId, setTranslatingMatchId] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([api.analytics(), api.matches(0)])
      .then(([a, m]) => {
        setAnalytics(a);
        setMatches(m.slice(0, 5));
      })
      .catch((error) => setStatus(error instanceof Error ? error.message : "Could not load dashboard."));
  }, []);

  async function collectNow() {
    setStatus("Collecting...");
    try {
      const result = await api.collect();
      setStatus(`Collected ${result.collected}, inserted ${result.inserted}, matched ${result.matched}.`);
      setAnalytics(await api.analytics());
      setMatches((await api.matches(0)).slice(0, 5));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not run collection.");
    }
  }

  async function track(jobId: string) {
    try {
      await api.saveApplication(jobId, "wishlist");
      setStatus("Saved to application tracker.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not save application.");
    }
  }

  async function generateCoverLetter(matchId: string) {
    const match = matches.find((item) => item.id === matchId);
    try {
      setGeneratingMatchId(matchId);
      setStatus(`Generating motivation letter${match ? ` for ${match.job.title}` : ""}...`);
      const response = await api.coverLetter(matchId, "English");
      setLetters((current) => ({ ...current, [matchId]: { text: response.cover_letter, language: "English" } }));
      setStatus("Motivation letter draft ready.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not generate the motivation letter.");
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
      setStatus(`Translating motivation letter to ${language}...`);
      const response = await api.translateCoverLetter(letter.text, language);
      setLetters((current) => ({ ...current, [matchId]: { text: response.text, language: response.language } }));
      setStatus(`Translated motivation letter to ${language}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not translate the motivation letter.");
    } finally {
      setTranslatingMatchId(null);
    }
  }

  async function copyLetter(matchId: string) {
    const letter = letters[matchId];
    if (!letter) return;
    await navigator.clipboard.writeText(letter.text);
    setStatus("Motivation letter copied.");
  }

  function downloadLetter(match: JobMatch) {
    const letter = letters[match.id];
    if (!letter) return;
    downloadMotivationLetterPdf(match, letter.text, letter.language);
  }

  return (
    <AuthGate>
      <Layout>
        <PageHeader
          title="Job Search Automation Lab"
          eyebrow="Portfolio automation"
          icon={ChartSpline}
          description="An automation-first job-search system for students and freshers: ingest alert emails and public sources, dedupe jobs, rank CV fit, and generate application kits."
          actions={
            <>
              <Link href="/automation" className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
                <Workflow className="h-4 w-4" />
                Automation
              </Link>
              <Link href="/jobs" className="inline-flex items-center gap-2 rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
                <Wand2 className="h-4 w-4" />
                Job inbox
              </Link>
              <button onClick={collectNow} className="inline-flex items-center gap-2 rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
                <RefreshCw className="h-4 w-4" />
                Collect now
              </button>
            </>
          }
        />
        {status && <p className="mt-4 rounded-md border border-mint bg-white px-4 py-3 text-sm font-medium text-moss shadow-soft">{status}</p>}
        <section className="mt-6 grid gap-4 md:grid-cols-4">
          <MetricCard label="Captured jobs" value={analytics?.total_jobs ?? "..."} icon={BriefcaseBusiness} hint="Every pasted, emailed, or collected job." tone="moss" />
          <MetricCard label="CV-ranked matches" value={analytics?.total_matches ?? "..."} icon={Sparkles} hint="Scored using resume and preferences." tone="coral" />
          <MetricCard label="Ready to apply" value={analytics?.high_matches ?? "..."} icon={ClipboardCheck} hint="High-fit opportunities worth action." tone="gold" />
          <MetricCard label="Pipeline stages" value={Object.keys(analytics?.applications_by_status ?? {}).length} icon={ChartSpline} hint="Wishlist, applied, interview, offer." tone="sky" />
        </section>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          <Link href="/jobs" className="rounded-md border border-stone-200 bg-white p-4 shadow-soft hover:border-moss">
            <Workflow className="h-5 w-5 text-moss" />
            <h2 className="mt-3 text-sm font-semibold text-ink">Run automation pipeline</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">Connect n8n alerts, run collectors, and score stored jobs.</p>
          </Link>
          <Link href="/resume" className="rounded-md border border-stone-200 bg-white p-4 shadow-soft hover:border-moss">
            <Upload className="h-5 w-5 text-coral" />
            <h2 className="mt-3 text-sm font-semibold text-ink">Refresh CV intelligence</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">Upload your latest resume before scoring new roles.</p>
          </Link>
          <Link href="/preferences" className="rounded-md border border-stone-200 bg-white p-4 shadow-soft hover:border-moss">
            <Search className="h-5 w-5 text-gold" />
            <h2 className="mt-3 text-sm font-semibold text-ink">Find student-fit roles</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">Filter internships, working-student jobs, Bavaria roles, and skills.</p>
          </Link>
        </section>

        <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,2fr)_380px]">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-ink">Latest ranked jobs</h2>
              <Link href="/jobs" className="text-sm font-semibold text-moss hover:text-ink">View all</Link>
            </div>
            <div className="mt-4 space-y-3">
              {matches.length === 0 && (
                <EmptyState
                  icon={BriefcaseBusiness}
                  title="No ranked jobs yet"
                  description="Add preferences, upload your resume, then collect jobs from the dashboard or import alert emails through n8n."
                  action={
                    <button onClick={collectNow} className="rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
                      Collect now
                    </button>
                  }
                />
              )}
              {matches.map((match) => (
                <JobCard
                  key={match.id}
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
              ))}
            </div>
          </div>
          <div>
            <div className="sticky top-6">
              <h2 className="text-lg font-semibold text-ink">Skill signals</h2>
              <div className="mt-4 rounded-md border border-stone-200 bg-white p-4 shadow-soft">
                {(analytics?.top_skills ?? []).length === 0 && <p className="text-sm leading-6 text-stone-600">Skill trends appear after jobs are collected and scored.</p>}
                {(analytics?.top_skills ?? []).map(([skill, count]) => (
                <div key={skill} className="mb-3">
                  <div className="flex justify-between text-sm">
                    <span>{skill}</span>
                    <span className="text-stone-500">{count}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-stone-100">
                    <div className="h-2 rounded-full bg-coral" style={{ width: `${Math.min(100, count * 12)}%` }} />
                  </div>
                </div>
              ))}
              </div>
              <div className="mt-4 rounded-md border border-stone-200 bg-ink p-4 text-white shadow-soft">
                <h2 className="text-sm font-semibold">Best next move</h2>
                <p className="mt-2 text-sm leading-6 text-stone-200">Keep LinkedIn, Indeed, StepStone, and XING alert emails flowing through n8n, then use this dashboard for dedupe, ranking, and letter drafts.</p>
              </div>
            </div>
          </div>
        </section>
      </Layout>
    </AuthGate>
  );
}
