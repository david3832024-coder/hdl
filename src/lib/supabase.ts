import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";

export type ProgressRow = {
  id?: string;
  user_id: string;
  email: string;
  stage: number;
  best_score: number;
  cleared: boolean;
  lives: number;
  last_checkpoint: number;
  updated_at?: string;
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    })
  : null;

const localProgressKey = "iron-jungle-demo-progress";

export function getLocalDemoSession(): Session {
  return {
    access_token: "demo",
    refresh_token: "demo",
    expires_in: 0,
    expires_at: 0,
    token_type: "bearer",
    user: {
      id: "demo-player",
      app_metadata: {},
      user_metadata: {},
      aud: "authenticated",
      created_at: new Date().toISOString(),
      email: "demo@local"
    }
  } as Session;
}

export function loadLocalProgress(): ProgressRow[] {
  try {
    return JSON.parse(localStorage.getItem(localProgressKey) ?? "[]") as ProgressRow[];
  } catch {
    return [];
  }
}

export function saveLocalProgress(row: ProgressRow): ProgressRow[] {
  const existing = loadLocalProgress();
  const index = existing.findIndex((item) => item.stage === row.stage);
  const next = {
    ...row,
    id: row.id ?? `${row.user_id}-${row.stage}`,
    updated_at: new Date().toISOString()
  };

  if (index >= 0) {
    existing[index] = {
      ...existing[index],
      ...next,
      best_score: Math.max(existing[index].best_score, next.best_score)
    };
  } else {
    existing.push(next);
  }

  localStorage.setItem(localProgressKey, JSON.stringify(existing));
  return existing;
}
