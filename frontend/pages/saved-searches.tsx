import { Bell, Plus, Search } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { AuthGate } from "../components/AuthGate";
import { EmptyState } from "../components/EmptyState";
import { Layout } from "../components/Layout";
import { PageHeader } from "../components/PageHeader";
import { api } from "../lib/api";

type SavedSearch = { id: string; name: string; query?: string };

export default function SavedSearchesPage() {
  const [searches, setSearches] = useState<SavedSearch[]>([]);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      setSearches(await api.savedSearches());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load saved searches.");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await api.createSavedSearch(name, query);
      setName("");
      setQuery("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create saved search.");
    }
  }

  return (
    <AuthGate>
      <Layout>
        <PageHeader
          title="Saved searches"
          eyebrow="Alerts"
          icon={Bell}
          description="Store repeatable search intents for internship and working-student roles. These pair well with source collectors and n8n email alerts."
        />
        {message && <p className="mt-4 rounded-md border border-mint bg-white px-4 py-3 text-sm font-medium text-moss shadow-soft">{message}</p>}
        <form onSubmit={submit} className="mt-6 grid gap-3 rounded-md border border-stone-200 bg-white p-5 shadow-soft md:grid-cols-[1fr_2fr_auto]">
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" required />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search query" />
          <button className="inline-flex items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-moss">
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {searches.length === 0 && (
            <div className="md:col-span-2">
              <EmptyState
                icon={Search}
                title="No saved searches yet"
                description="Create searches like 'Werkstudent Data Analytics Bavaria' or 'Praktikum Digital Health Munich' to keep your search language consistent."
              />
            </div>
          )}
          {searches.map((search) => (
            <div key={search.id} className="rounded-md border border-stone-200 bg-white p-4 shadow-soft">
              <p className="font-semibold text-ink">{search.name}</p>
              <p className="mt-1 text-sm text-stone-600">{search.query || "All jobs"}</p>
            </div>
          ))}
        </div>
      </Layout>
    </AuthGate>
  );
}
