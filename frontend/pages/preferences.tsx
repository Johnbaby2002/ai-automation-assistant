import { BellRing, Save, Settings, SlidersHorizontal } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { AuthGate } from "../components/AuthGate";
import { Layout } from "../components/Layout";
import { PageHeader } from "../components/PageHeader";
import { api } from "../lib/api";
import type { Preference } from "../lib/types";

const emptyPreference: Preference = {
  job_titles: [],
  skills: [],
  locations: [],
  work_modes: ["remote", "hybrid"],
  salary_min: null,
  industries: [],
  experience_level: "",
  preferred_languages: [],
  blacklist_keywords: [],
  preferred_companies: [],
  telegram_chat_id: "",
  email_notifications_enabled: false,
  telegram_notifications_enabled: true,
  notification_threshold: 75
};

function split(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function join(value: string[] | undefined): string {
  return (value ?? []).join(", ");
}

export default function PreferencesPage() {
  const [preference, setPreference] = useState<Preference>(emptyPreference);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void api.getPreferences()
      .then((data) => data && setPreference(data))
      .catch((error) => setMessage(error instanceof Error ? error.message : "Could not load preferences."));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await api.savePreferences(preference);
      await api.scoreExisting();
      setMessage("Preferences saved and existing jobs rescored.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save preferences.");
    }
  }

  return (
    <AuthGate>
      <Layout>
        <PageHeader
          title="Preferences"
          eyebrow="Matching profile"
          icon={Settings}
          description="Keep these focused on your Bavaria health-informatics internship and working-student search. Existing jobs are rescored after saving."
        />
        <form onSubmit={submit} className="mt-6 space-y-5">
          <section className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-moss" />
              <h2 className="text-lg font-semibold text-ink">Match criteria</h2>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <Field label="Job titles" value={join(preference.job_titles)} onChange={(value) => setPreference({ ...preference, job_titles: split(value) })} />
              <Field label="Skills" value={join(preference.skills)} onChange={(value) => setPreference({ ...preference, skills: split(value) })} />
              <Field label="Locations" value={join(preference.locations)} onChange={(value) => setPreference({ ...preference, locations: split(value) })} />
              <Field label="Industries" value={join(preference.industries)} onChange={(value) => setPreference({ ...preference, industries: split(value) })} />
              <Field label="Preferred companies" value={join(preference.preferred_companies)} onChange={(value) => setPreference({ ...preference, preferred_companies: split(value) })} />
              <Field label="Blacklist keywords" value={join(preference.blacklist_keywords)} onChange={(value) => setPreference({ ...preference, blacklist_keywords: split(value) })} />
              <Field label="Languages" value={join(preference.preferred_languages)} onChange={(value) => setPreference({ ...preference, preferred_languages: split(value) })} />
              <Field label="Experience level" value={preference.experience_level ?? ""} onChange={(value) => setPreference({ ...preference, experience_level: value })} />
              <label className="text-sm font-medium text-stone-600">
                Work modes
                <select multiple value={preference.work_modes} onChange={(event) => setPreference({ ...preference, work_modes: Array.from(event.target.selectedOptions).map((option) => option.value) })}>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-site</option>
                </select>
              </label>
              <label className="text-sm font-medium text-stone-600">
                Salary minimum
                <input type="number" value={preference.salary_min ?? ""} onChange={(event) => setPreference({ ...preference, salary_min: event.target.value ? Number(event.target.value) : null })} />
              </label>
            </div>
          </section>

          <section className="rounded-md border border-stone-200 bg-white p-5 shadow-soft">
            <div className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-coral" />
              <h2 className="text-lg font-semibold text-ink">Notifications</h2>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <label className="text-sm font-medium text-stone-600">
                Telegram chat ID
                <input value={preference.telegram_chat_id ?? ""} onChange={(event) => setPreference({ ...preference, telegram_chat_id: event.target.value })} />
              </label>
              <label className="text-sm font-medium text-stone-600">
                Notification threshold
                <input type="number" min="0" max="100" value={preference.notification_threshold} onChange={(event) => setPreference({ ...preference, notification_threshold: Number(event.target.value) })} />
              </label>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input className="w-auto" type="checkbox" checked={preference.telegram_notifications_enabled} onChange={(event) => setPreference({ ...preference, telegram_notifications_enabled: event.target.checked })} />
                  Telegram
                </label>
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input className="w-auto" type="checkbox" checked={preference.email_notifications_enabled} onChange={(event) => setPreference({ ...preference, email_notifications_enabled: event.target.checked })} />
                  Email
                </label>
              </div>
            </div>
          </section>

          <div>
            <button className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
              <Save className="h-4 w-4" />
              Save preferences
            </button>
            {message && <p className="mt-3 rounded-md border border-mint bg-white px-4 py-3 text-sm font-medium text-moss shadow-soft">{message}</p>}
          </div>
        </form>
      </Layout>
    </AuthGate>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm font-medium text-stone-600">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
