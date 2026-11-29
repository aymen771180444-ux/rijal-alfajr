import type { SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || 'http://localhost:54321';
export const SUPABASE_ANON_KEY: string =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'anon-key-missing';

let clientPromise: Promise<SupabaseClient> | null = null;

/** The client, loaded on first use so supabase-js stays out of the first bundle (C-06). */
export function getSupabase(): Promise<SupabaseClient> {
  clientPromise ??= import('@supabase/supabase-js').then((m) =>
    m.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    }),
  );
  clientPromise.catch(() => {
    clientPromise = null; // chunk failed to load (offline before caching): retry next time
  });
  return clientPromise;
}

/** Returns the current user id, signing in anonymously on first launch. Throws when offline and no session. */
export async function ensureSession(): Promise<string> {
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const res = await supabase.auth.signInAnonymously();
  if (res.error || !res.data.user) throw res.error ?? new Error('no_session');
  return res.data.user.id;
}
