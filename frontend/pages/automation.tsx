import { CheckCircle2, Copy, Inbox, Mail, Play, RefreshCw, Route, ShieldCheck, Workflow, Zap } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { AuthGate } from "../components/AuthGate";
import { Layout } from "../components/Layout";
import { PageHeader } from "../components/PageHeader";
import { api } from "../lib/api";

const inboundUrl = "http://host.docker.internal:8000/api/v1/inbound/jobs";
const bulkInboundUrl = "http://host.docker.internal:8000/api/v1/inbound/jobs/bulk";
const inboundToken = "job-alert-ai-assistant-2026";

const pipeline = [
  { title: "Alert arrives", text: "LinkedIn, Indeed, StepStone, XING, or Gmail alert email lands in n8n.", icon: Mail },
  { title: "Extract jobs", text: "n8n turns one email into one or many normalized job payloads.", icon: Route },
  { title: "Import and dedupe", text: "FastAPI stores unique jobs in PostgreSQL using source IDs and canonical hashes.", icon: Inbox },
  { title: "AI score", text: "OpenAI or local fallback compares the job with CV, preferences, and student-role signals.", icon: Zap },
  { title: "Application kit", text: "High-fit jobs get summaries, skill gaps, tracking, and motivation-letter drafts.", icon: CheckCircle2 }
];

const jsonExample = `{
  "source": "linkedin_email_alert",
  "title": "Werkstudent Data Analytics",
  "company": "Example Health GmbH",
  "location": "Munich, Bavaria",
  "apply_url": "https://example.com/job",
  "candidate_urls": ["https://example.com/job"],
  "description": "Paste the useful responsibilities and requirements from the alert or job page."
}`;

function Snippet({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }
  return (
    <div className="rounded-md border border-stone-200 bg-white p-4 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">{label}</p>
        <button onClick={copy} className="inline-flex items-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100">
          <Copy className="h-3.5 w-3.5" />
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="mt-3 overflow-x-auto rounded-md bg-stone-100 p-3 text-xs leading-5 text-stone-700">{value}</pre>
    </div>
  );
}

export default function AutomationPage() {
  const [status, setStatus] = useState("");

  async function runCollection() {
    setStatus("Running collectors and scoring jobs...");
    try {
      const result = await api.collect();
      setStatus(`Automation run complete: collected ${result.collected}, inserted ${result.inserted}, matched ${result.matched}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not run collectors.");
    }
  }

  async function scoreExisting() {
    setStatus("Scoring existing stored jobs...");
    try {
      const result = await api.scoreExisting();
      setStatus(`Scored ${result.matched} existing jobs.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not score stored jobs.");
    }
  }

  return (
    <AuthGate>
      <Layout>
        <PageHeader
          title="Job Search Automation Lab"
          eyebrow="Portfolio automation"
          icon={Workflow}
          description="A student/fresher job-search automation system: email alerts and public collectors flow into a backend pipeline that dedupes, scores CV fit, and prepares application drafts."
          actions={
            <>
              <button onClick={runCollection} className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
                <Play className="h-4 w-4" />
                Run collectors
              </button>
              <button onClick={scoreExisting} className="inline-flex items-center gap-2 rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100">
                <RefreshCw className="h-4 w-4" />
                Score stored jobs
              </button>
            </>
          }
        />

        {status && <p className="mt-4 rounded-md border border-mint bg-white px-4 py-3 text-sm font-medium text-moss shadow-soft">{status}</p>}

        <section className="mt-6 grid gap-4 lg:grid-cols-5">
          {pipeline.map((step, index) => {
            const Icon = step.icon;
            return (
              <article key={step.title} className="rounded-md border border-stone-200 bg-white p-4 shadow-soft">
                <div className="flex items-center justify-between gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-md bg-mint text-moss">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-semibold text-stone-400">0{index + 1}</span>
                </div>
                <h2 className="mt-4 text-sm font-semibold text-ink">{step.title}</h2>
                <p className="mt-2 text-sm leading-6 text-stone-600">{step.text}</p>
              </article>
            );
          })}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-moss" />
              <h2 className="text-lg font-semibold text-ink">Why this works as an automation project</h2>
            </div>
            <div className="mt-4 grid gap-2 text-sm text-stone-700">
              {[
                "Avoids brittle scraping of private LinkedIn/Indeed pages.",
                "Uses real automation inputs: email alerts, RSS, APIs, company pages, and manual capture.",
                "Shows backend engineering: FastAPI, PostgreSQL, SQLAlchemy, scheduler, retries, dedupe.",
                "Shows AI product value: CV fit scoring, skill gaps, summaries, motivation letters.",
                "Demonstrates a useful workflow for students and freshers looking for internships or working-student roles."
              ].map((item) => (
                <div key={item} className="rounded-md bg-stone-100 px-3 py-2">{item}</div>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-stone-200 bg-ink p-5 text-white shadow-soft">
            <Zap className="h-5 w-5 text-mint" />
            <h2 className="mt-3 text-lg font-semibold">Primary demo flow</h2>
            <ol className="mt-4 space-y-3 text-sm leading-6 text-stone-200">
              <li>1. Upload a student CV in <Link href="/resume" className="font-semibold text-mint">Resume</Link>.</li>
              <li>2. Configure Bavaria internship / working-student preferences.</li>
              <li>3. Send alert emails through n8n into the inbound endpoint.</li>
              <li>4. Review scored jobs in <Link href="/jobs" className="font-semibold text-mint">Job Inbox</Link>.</li>
              <li>5. Generate and download a motivation letter for a high-fit job.</li>
            </ol>
          </div>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <Snippet label="n8n single-job endpoint" value={`POST ${inboundUrl}\nHeader: X-Inbound-Token: ${inboundToken}`} />
          <Snippet label="n8n bulk endpoint" value={`POST ${bulkInboundUrl}\nHeader: X-Inbound-Token: ${inboundToken}`} />
          <Snippet label="Single job JSON body" value={jsonExample} />
          <Snippet label="Bulk JSON body" value={`[\n  ${jsonExample.replace(/\n/g, "\n  ")}\n]`} />
        </section>
      </Layout>
    </AuthGate>
  );
}
