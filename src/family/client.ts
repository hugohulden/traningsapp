import type { SupabaseClient } from '@supabase/supabase-js';
import { APP, SUPABASE_KEY, SUPABASE_URL } from './app';
import { loadSettings, saveSettings } from './store';

let cached: Promise<SupabaseClient> | null = null;

/** Egen inloggning, skild från allt annat i appen. Laddas först när den behövs. */
export function client(): Promise<SupabaseClient> {
  cached ??= import('@supabase/supabase-js').then(
    // Familjens appar ligger på samma domän: storageKey måste vara olika i varje app.
    ({ createClient }) => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: `familj-inloggning-${APP}`, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }),
  );
  cached.catch(() => (cached = null));
  return cached;
}

export type JoinResult = 'ok' | 'taken' | 'wrong_code';

export async function joinFamily(code: string, name: string, color: string, takeOver = false): Promise<JoinResult> {
  const sb = await client();
  const { data } = await sb.auth.getSession();
  if (!data.session) {
    const { error } = await sb.auth.signInAnonymously();
    if (error) throw error;
  }
  const res = await sb.rpc('join_family', { family_code: code, member_name: name, member_color: color, take_over: takeOver });
  if (res.error) throw res.error;
  const r = res.data as { status: JoinResult; family_id: string; user_id: string };
  if (r.status === 'ok') await saveSettings({ name, color, member: { userId: r.user_id, familyId: r.family_id } });
  return r.status;
}

/** Namn och färg syns i allas flöden. */
export async function updateMember(patch: { name?: string; color?: string; goal?: string | null }): Promise<void> {
  const { member } = await loadSettings();
  if (!member) return;
  const { error } = await (await client()).from('members').update(patch).eq('user_id', member.userId);
  if (error) throw error;
}
