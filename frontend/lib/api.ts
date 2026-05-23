import type { Analytics, Application, Job, JobMatch, JobTextInput, ManualJobInput, Preference, TokenResponse } from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("job-alert-token");
}

export function setToken(token: string): void {
  window.localStorage.setItem("job-alert-token", token);
}

export function clearToken(): void {
  window.localStorage.removeItem("job-alert-token");
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch (error) {
    throw new Error(error instanceof Error ? `Backend is not reachable: ${error.message}` : "Backend is not reachable");
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(error.detail || "Request failed");
  }
  return response.json() as Promise<T>;
}

export const api = {
  login: (email: string, password: string) =>
    request<TokenResponse>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (email: string, password: string, full_name: string) =>
    request<TokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name })
    }),
  analytics: () => request<Analytics>("/analytics"),
  jobs: (limit = 500, query = "") => request<Job[]>(`/jobs?limit=${limit}${query ? `&query=${encodeURIComponent(query)}` : ""}`),
  matches: (minScore = 0, limit = 500) => request<JobMatch[]>(`/jobs/matches?min_score=${minScore}&limit=${limit}`),
  collect: () => request<{ collected: number; inserted: number; matched: number }>("/jobs/collect", { method: "POST" }),
  importManualJob: (payload: ManualJobInput) =>
    request<JobMatch>("/jobs/manual", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  importJobText: (payload: JobTextInput) =>
    request<JobMatch>("/jobs/from-text", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  scoreExisting: () => request<{ matched: number }>("/jobs/score-existing", { method: "POST" }),
  coverLetter: (job_match_id: string, language?: string) =>
    request<{ cover_letter: string }>("/jobs/cover-letter", {
      method: "POST",
      body: JSON.stringify({ job_match_id, language })
    }),
  translateCoverLetter: (text: string, target_language: string) =>
    request<{ text: string; language: string }>("/jobs/cover-letter/translate", {
      method: "POST",
      body: JSON.stringify({ text, target_language })
    }),
  getPreferences: () => request<Preference | null>("/preferences"),
  savePreferences: (payload: Preference) =>
    request<Preference>("/preferences", { method: "PUT", body: JSON.stringify(payload) }),
  uploadResume: (formData: FormData) =>
    request("/resumes", {
      method: "POST",
      body: formData
    }),
  applications: () => request<Application[]>("/applications"),
  saveApplication: (job_id: string, status: string, notes?: string) =>
    request<Application>("/applications", {
      method: "POST",
      body: JSON.stringify({ job_id, status, notes })
    }),
  savedSearches: () => request<Array<{ id: string; name: string; query?: string; filters: Record<string, unknown> }>>("/saved-searches"),
  createSavedSearch: (name: string, query: string) =>
    request("/saved-searches", {
      method: "POST",
      body: JSON.stringify({ name, query, filters: {}, is_active: true })
    })
};
