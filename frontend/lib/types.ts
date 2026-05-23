export type TokenResponse = {
  access_token: string;
  token_type: string;
};

export type Preference = {
  id?: string;
  job_titles: string[];
  skills: string[];
  locations: string[];
  work_modes: string[];
  salary_min?: number | null;
  industries: string[];
  experience_level?: string | null;
  preferred_languages: string[];
  blacklist_keywords: string[];
  preferred_companies: string[];
  telegram_chat_id?: string | null;
  email_notifications_enabled: boolean;
  telegram_notifications_enabled: boolean;
  notification_threshold: number;
};

export type Job = {
  id: string;
  source: string;
  title: string;
  company: string;
  location?: string | null;
  work_mode: string;
  salary_min?: number | null;
  salary_max?: number | null;
  currency?: string | null;
  description: string;
  apply_url: string;
  posted_at?: string | null;
  created_at: string;
};

export type JobMatch = {
  id: string;
  score: number;
  matching_skills: string[];
  missing_skills: string[];
  explanation: string;
  application_chance: number;
  summary: string;
  cover_letter_draft?: string | null;
  rejection_prediction?: string | null;
  notified_at?: string | null;
  job: Job;
};

export type MotivationLetterState = {
  text: string;
  language: string;
};

export type ManualJobInput = {
  title: string;
  company: string;
  location?: string;
  apply_url: string;
  candidate_urls?: string[];
  description: string;
};

export type JobTextInput = {
  raw_text: string;
  apply_url?: string | null;
};

export type Application = {
  id: string;
  status: string;
  notes?: string | null;
  applied_at?: string | null;
  job: Job;
};

export type Analytics = {
  total_jobs: number;
  total_matches: number;
  high_matches: number;
  applications_by_status: Record<string, number>;
  top_skills: [string, number][];
};
