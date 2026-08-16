import { SupabaseClient, createClient } from "@supabase/supabase-js";

/**
 * Server-side Supabase client.
 *
 * Uses the secret (service_role) key, so it bypasses row-level security — it
 * must therefore only ever be imported from route handlers under
 * `src/app/api/**`, never from a "use client" component.
 *
 * Returns null when the env vars are absent, which is the signal `db.ts` uses
 * to fall back to the local JSON store. That keeps `npm run dev` working on a
 * fresh clone with no Supabase project at all.
 */

let client: SupabaseClient | null = null;
let checked = false;

export function getSupabase(): SupabaseClient | null {
  if (checked) return client;
  checked = true;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

export function isSupabaseConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}
