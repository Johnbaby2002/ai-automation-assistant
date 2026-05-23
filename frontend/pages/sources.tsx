import { ExternalLink, Globe2, Inbox, Mail, Save, Search, Server, ShieldCheck, UserRoundCheck, Workflow } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AuthGate } from "../components/AuthGate";
import { Layout } from "../components/Layout";
import { PageHeader } from "../components/PageHeader";

const apiSources = [
  {
    name: "Arbeitsagentur",
    status: "Enabled",
    note: "German public job-search source. Best for Bavaria internship and working-student roles.",
    config: "ARBEITSAGENTUR_ENABLED=true"
  },
  {
    name: "Remotive",
    status: "Enabled",
    note: "Remote tech/data roles. Useful as a wider backup source, then AI filters by your profile.",
    config: "REMOTIVE_ENABLED=true"
  },
  {
    name: "Adzuna",
    status: "Needs API key",
    note: "Strong general job-search API. Add app_id/app_key to enable Germany/Bavaria searches.",
    config: "ADZUNA_ENABLED=true"
  },
  {
    name: "Jooble",
    status: "Needs API key",
    note: "Broad job search API. Add a key to pull keyword and location based jobs.",
    config: "JOOBLE_ENABLED=true"
  },
  {
    name: "Google Search",
    status: "Needs API key + CX",
    note: "Uses Google Programmable Search JSON API to discover public job pages across LinkedIn, Indeed, XING, StepStone, Glassdoor, and career pages.",
    config: "GOOGLE_SEARCH_ENABLED=true"
  }
];

const portals = [
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/jobs/",
    note: "Use saved alerts and n8n import. Direct private feed linking is intentionally not supported."
  },
  {
    name: "Indeed",
    href: "https://de.indeed.com/",
    note: "Use saved alerts. The n8n extractor now ranks real job links above tracking links."
  },
  {
    name: "StepStone",
    href: "https://www.stepstone.de/",
    note: "Use saved searches and alert emails for local CV-aware ranking."
  },
  {
    name: "XING",
    href: "https://www.xing.com/jobs",
    note: "Use alerts and forward them into the app through n8n or the inbound API."
  }
];

const profilePortalNames = ["LinkedIn", "Indeed", "StepStone", "XING", "Glassdoor"];

const searchStrings = [
  "Werkstudent",
  "Praktikum",
  "Data Analytics",
  "Digital Health",
  "Web Development"
];

const watchedCompanies = [
  "Siemens Healthineers",
  "Roche",
  "Brainlab",
  "Celonis",
  "Personio",
  "DocuWare"
];

function portalSearchUrl(portal: string, query: string, location: string): string {
  const encodedQuery = encodeURIComponent(query);
  const encodedLocation = encodeURIComponent(location);
  const googleQuery = encodeURIComponent(`${query} ${location} internship OR werkstudent site:linkedin.com/jobs OR site:de.indeed.com OR site:xing.com/jobs OR site:stepstone.de`);
  switch (portal) {
    case "LinkedIn":
      return `https://www.linkedin.com/jobs/search/?keywords=${encodedQuery}&location=${encodedLocation}`;
    case "Indeed":
      return `https://de.indeed.com/jobs?q=${encodedQuery}&l=${encodedLocation}&fromage=7`;
    case "StepStone":
      return `https://www.stepstone.de/jobs/${encodedQuery.replace(/%20/g, "-")}/in-${encodedLocation.replace(/%20/g, "-")}`;
    case "XING":
      return `https://www.xing.com/jobs/search?keywords=${encodedQuery}&location=${encodedLocation}`;
    case "Glassdoor":
      return `https://www.glassdoor.de/Job/jobs.htm?sc.keyword=${encodedQuery}&locT=C&locId=1154530`;
    case "Google":
      return `https://www.google.com/search?q=${googleQuery}&tbs=qdr:w`;
    default:
      return "https://www.google.com/search";
  }
}

export default function SourcesPage() {
  const [query, setQuery] = useState("Werkstudent Data Analytics Health Informatics");
  const [location, setLocation] = useState("Bayern");
  const [profileLinks, setProfileLinks] = useState<Record<string, string>>({});
  const [profileMessage, setProfileMessage] = useState("");
  const launchers = useMemo(
    () => ["Google", "LinkedIn", "Indeed", "StepStone", "XING", "Glassdoor"].map((portal) => ({ portal, href: portalSearchUrl(portal, query, location) })),
    [query, location]
  );

  useEffect(() => {
    const stored = window.localStorage.getItem("job-alert-profile-links");
    if (stored) {
      setProfileLinks(JSON.parse(stored) as Record<string, string>);
    }
  }, []);

  function saveProfileLinks() {
    window.localStorage.setItem("job-alert-profile-links", JSON.stringify(profileLinks));
    setProfileMessage("Portal links saved in this browser. Alert emails still need n8n/import to appear inside Jobs.");
  }

  return (
    <AuthGate>
      <Layout>
        <PageHeader
          title="Automation connectors"
          eyebrow="Inputs"
          icon={Inbox}
          description="Configure the inputs for the automation project: public APIs, career pages, profile-search launchers, and n8n email alerts from LinkedIn, Indeed, StepStone, XING, and Glassdoor."
          actions={
            <Link href="/jobs" className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
              <Search className="h-4 w-4" />
              Job inbox
            </Link>
          }
        />

        <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {apiSources.map((source) => (
            <article key={source.name} className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-md bg-stone-100 text-moss">
                    <Server className="h-5 w-5" />
                  </span>
                  <h2 className="text-lg font-semibold text-ink">{source.name}</h2>
                </div>
                <span className={`rounded-md px-2 py-1 text-xs font-semibold ${source.status === "Enabled" ? "bg-mint text-ink" : "bg-amber-100 text-amber-900"}`}>
                  {source.status}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-stone-600">{source.note}</p>
              <div className="mt-4 rounded-md bg-stone-100 px-3 py-2 font-mono text-xs text-stone-700">{source.config}</div>
            </article>
          ))}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <Globe2 className="h-5 w-5 text-coral" />
              <h2 className="text-lg font-semibold text-ink">Active Search Terms</h2>
            </div>
            <div className="mt-4 grid gap-2 font-mono text-xs text-stone-700">
              {searchStrings.map((query) => (
                <div key={query} className="rounded-md bg-stone-100 px-3 py-2">
                  {query}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-moss" />
              <h2 className="text-lg font-semibold text-ink">Company Watchlist</h2>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {watchedCompanies.map((company) => (
                <span key={company} className="rounded-md bg-mint px-2 py-1 text-xs font-medium text-ink">
                  {company}
                </span>
              ))}
            </div>
            <p className="mt-4 text-sm leading-6 text-stone-600">
              Edit <span className="font-mono">COMPANY_CAREER_PAGES</span> in <span className="font-mono">backend/.env</span> to add more direct career pages.
            </p>
          </div>
        </section>

        <section className="mt-6 rounded-md border border-stone-200 bg-white p-5 shadow-soft">
          <div className="flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-md bg-mint text-moss">
              <UserRoundCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-ink">Profile Search Launcher</h2>
              <p className="text-sm text-stone-500">Open targeted searches in your already logged-in browser accounts.</p>
            </div>
          </div>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-stone-600">
            Use your own logged-in LinkedIn, Indeed, StepStone, XING, and Glassdoor sessions in the browser. The app opens targeted
            searches but does not store passwords, scrape private feeds, or impersonate your accounts.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_220px]">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search keywords" />
            <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Location" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {launchers.map((launcher) => (
              <a
                key={launcher.portal}
                href={launcher.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-md border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-100"
              >
                <ExternalLink className="h-4 w-4" />
                {launcher.portal}
              </a>
            ))}
          </div>
          <p className="mt-4 text-sm leading-6 text-stone-600">
            After opening a result, either save an alert on that platform or paste/import the job ad into <Link href="/jobs" className="font-semibold text-moss">Jobs</Link>.
          </p>
        </section>

        <section className="mt-6 rounded-md border border-stone-200 bg-white p-5 shadow-soft">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-md bg-stone-100 text-moss">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-ink">Private Portal Connections</h2>
                <p className="text-sm text-stone-500">Save your own job-search/profile URLs and use email alerts to bring jobs into this app.</p>
              </div>
            </div>
            <button onClick={saveProfileLinks} className="inline-flex shrink-0 items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
              <Save className="h-4 w-4" />
              Save links
            </button>
          </div>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-stone-600">
            LinkedIn, Indeed, XING, StepStone, and Glassdoor do not provide a simple personal-job-feed API for this kind of local app. The reliable setup is: save your search or profile URL here, keep alerts enabled on each portal, then send those alert emails to n8n so the jobs appear in the Jobs page.
          </p>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {profilePortalNames.map((portal) => (
              <label key={portal} className="text-sm font-medium text-stone-600">
                {portal} saved jobs/search URL
                <div className="mt-1 flex gap-2">
                  <input
                    value={profileLinks[portal] ?? ""}
                    onChange={(event) => setProfileLinks((current) => ({ ...current, [portal]: event.target.value }))}
                    placeholder={`https://${portal.toLowerCase()}.com/...`}
                  />
                  {profileLinks[portal] && (
                    <a href={profileLinks[portal]} target="_blank" rel="noreferrer" className="grid h-10 w-10 shrink-0 place-items-center rounded-md border border-stone-300 text-stone-700 hover:bg-stone-100" title={`Open ${portal}`}>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </label>
            ))}
          </div>
          {profileMessage && <p className="mt-4 rounded-md border border-mint bg-stone-50 px-4 py-3 text-sm font-medium text-moss">{profileMessage}</p>}
          <div className="mt-4 rounded-md bg-stone-100 px-4 py-3 text-sm leading-6 text-stone-700">
            Jobs from these accounts become visible in <Link href="/jobs" className="font-semibold text-moss">Jobs</Link> when n8n posts alert emails to <span className="font-mono">/api/v1/inbound/jobs</span>. For one-off ads, paste the full job ad directly on the Jobs page.
          </div>
        </section>

        <section className="mt-6 grid gap-4 md:grid-cols-2">
          {portals.map((portal) => (
            <article key={portal.name} className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-ink">{portal.name}</h2>
                  <p className="mt-1 text-sm font-medium text-moss">Use saved alerts or paste job ads</p>
                </div>
                <a
                  href={portal.href}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border border-stone-300 p-2 text-stone-700 hover:bg-stone-100"
                  title={`Open ${portal.name}`}
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
              <p className="mt-4 text-sm leading-6 text-stone-600">{portal.note}</p>
            </article>
          ))}
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <Workflow className="h-5 w-5 text-coral" />
              <h2 className="text-lg font-semibold text-ink">Recommended Workflow</h2>
            </div>
            <ol className="mt-4 space-y-3 text-sm leading-6 text-stone-700">
              <li>1. Let public collectors run every 30 minutes.</li>
              <li>2. Keep saved alerts on LinkedIn, Indeed, StepStone, and XING.</li>
              <li>3. Route alert emails into the app through n8n.</li>
              <li>
                4. Review matches in <Link href="/jobs" className="font-semibold text-moss">Jobs</Link>, then generate the motivation letter.
              </li>
            </ol>
          </div>

          <div className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-coral" />
              <h2 className="text-lg font-semibold text-ink">n8n Inbound API</h2>
            </div>
            <div className="mt-4 space-y-2 font-mono text-xs text-stone-700">
              <div className="rounded-md bg-stone-100 px-3 py-2">POST http://host.docker.internal:8000/api/v1/inbound/jobs</div>
              <div className="rounded-md bg-stone-100 px-3 py-2">Bulk: POST http://host.docker.internal:8000/api/v1/inbound/jobs/bulk</div>
              <div className="rounded-md bg-stone-100 px-3 py-2">Header: X-Inbound-Token: job-alert-ai-assistant-2026</div>
              <div className="rounded-md bg-stone-100 px-3 py-2">Body: JSON with title, company, location, apply_url, description</div>
            </div>
          </div>
        </section>
      </Layout>
    </AuthGate>
  );
}
