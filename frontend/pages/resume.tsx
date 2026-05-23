import { FileText, Sparkles, Upload } from "lucide-react";
import { FormEvent, useState } from "react";
import { AuthGate } from "../components/AuthGate";
import { Layout } from "../components/Layout";
import { PageHeader } from "../components/PageHeader";
import { api } from "../lib/api";

export default function ResumePage() {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    setMessage("Uploading and extracting resume...");
    const formData = new FormData();
    formData.append("file", file);
    try {
      await api.uploadResume(formData);
      setMessage("Resume processed and jobs rescored.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not upload resume.");
    }
  }

  return (
    <AuthGate>
      <Layout>
        <PageHeader
          title="Resume intelligence"
          eyebrow="CV"
          icon={FileText}
          description="Upload the latest CV so the matcher and motivation-letter generator can use your projects, education, skills, and health-informatics context."
        />
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,640px)_1fr]">
          <form onSubmit={submit} className="rounded-md border border-stone-200 bg-white p-6 shadow-soft">
            <label className="text-sm font-medium text-stone-600">
              PDF, DOCX, or TXT
              <input type="file" accept=".pdf,.docx,.txt" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </label>
            <button className="mt-4 inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
              <Upload className="h-4 w-4" />
              Upload resume
            </button>
            {message && <p className="mt-3 rounded-md border border-mint bg-stone-50 px-4 py-3 text-sm font-medium text-moss">{message}</p>}
          </form>
          <section className="rounded-md border border-stone-200 bg-white p-6 shadow-soft">
            <Sparkles className="h-5 w-5 text-coral" />
            <h2 className="mt-3 text-lg font-semibold text-ink">What gets extracted</h2>
            <div className="mt-4 grid gap-2 text-sm text-stone-600">
              {["Skills and technologies", "Education and experience", "Projects and domain context", "Application strengths for each job"].map((item) => (
                <div key={item} className="rounded-md bg-stone-100 px-3 py-2">{item}</div>
              ))}
            </div>
          </section>
        </div>
      </Layout>
    </AuthGate>
  );
}
