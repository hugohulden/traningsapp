/** Familjeflödet mot Supabase. Allt här får misslyckas utan att träningsdelen påverkas.
 * Samma kod som i hugohulden/familjetraning. */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { mondayOf, today } from '../lib/dates';
import { client } from './client';
import { shrink } from './image';
import { db, loadSettings, saveSettings, uid, type PostStats, type ShareItem } from './store';

export type Reaction = 'eld' | 'hjarta' | 'tumme' | 'applad';
export interface Member {
  user_id: string;
  name: string;
  color: string;
  goal: string | null;
}
export interface Post {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  stats: PostStats;
  text: string;
  photos: string[];
  created_at: string;
  reactions: { user_id: string; emoji: Reaction }[];
}
export interface Feed {
  members: Member[];
  posts: Post[];
  /** Delade pass den här veckan per person. */
  week: Record<string, number>;
  more: boolean;
}

const BUCKET = 'familjebilder';
const POST = 'id, user_id, kind, title, stats, text, photos, created_at, reactions(user_id, emoji)';
const PAGE = 20;

export class NotMember extends Error {}

export async function fetchFeed(count = PAGE): Promise<Feed> {
  const s = await loadSettings();
  if (!s.member) throw new NotMember();
  const sb = await client();
  const { data: ses } = await sb.auth.getSession();
  if (!ses.session) {
    await saveSettings({ member: null });
    throw new NotMember();
  }
  const [m, p, w] = await Promise.all([
    sb.from('members').select('user_id, name, color, goal').order('created_at'),
    sb.from('posts').select(POST).order('created_at', { ascending: false }).limit(count + 1),
    sb.from('posts').select('user_id, stats').gte('stats->>date', mondayOf(today())),
  ]);
  const err = m.error ?? p.error ?? w.error;
  if (err) throw err;
  if (!m.data!.some((x) => x.user_id === s.member!.userId)) {
    // Personen har gått med från en ny telefon – den här är inte längre kopplad.
    await saveSettings({ member: null, pushOn: false });
    throw new NotMember();
  }
  const week: Feed['week'] = {};
  for (const x of w.data as { user_id: string; stats: PostStats }[]) if (x.stats.counts !== false) week[x.user_id] = (week[x.user_id] ?? 0) + 1;
  const posts = p.data as unknown as Post[];
  const feed: Feed = { members: m.data as Member[], posts: posts.slice(0, count), week, more: posts.length > count };
  await db.kv.put({ key: 'feed', value: { ...feed, posts: feed.posts.slice(0, PAGE) } });
  return feed;
}

/** Senast hämtade flödet, även utan nät. */
export const useCachedFeed = () => useLiveQuery(async () => (await db.kv.get('feed'))?.value as Feed | undefined, []);

export function useFeed(joined: boolean) {
  const cached = useCachedFeed();
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState(false);
  const [count, setCount] = useState(PAGE);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!joined) return;
    let on = true;
    const go = () => {
      void flushOutbox()
        .then(() => fetchFeed(count))
        .then((f) => on && (setFeed(f), setError(false)))
        .catch((e) => on && setError(!(e instanceof NotMember)));
    };
    go();
    const vis = () => document.visibilityState === 'visible' && go();
    const t = setInterval(vis, 60_000);
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('online', vis);
    return () => {
      on = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('online', vis);
    };
  }, [joined, count, n]);
  return { feed: feed ?? cached ?? null, error, reload: () => setN((x) => x + 1), more: () => setCount((c) => c + PAGE) };
}

// ---------------------------------------------------------------- Dela

export async function share(w: ShareItem, text: string, files: Blob[]): Promise<'delad' | 'köad'> {
  const { member } = await loadSettings();
  if (!member) throw new NotMember();
  const id = uid();
  const photos = await Promise.all(files.map(async (f) => ({ path: `${member.familyId}/${member.userId}/${uid()}.jpg`, data: await (await shrink(f)).arrayBuffer() })));
  await db.transaction('rw', db.outbox, db.handled, async () => {
    await db.outbox.put({ id, kind: w.kind, title: w.title.slice(0, 80), stats: w.stats, text: text.trim(), photos, createdAt: Date.now() });
    await db.handled.put({ id: w.id, postId: id, at: Date.now() });
  });
  await flushOutbox();
  if (await db.outbox.get(id)) return 'köad';
  void fetchFeed().catch(() => {});
  return 'delad';
}

let flushing: Promise<void> | null = null;
/** Skickar väntande inlägg. Säker att köra om: id och bildnamn är bestämda i förväg. */
export function flushOutbox(): Promise<void> {
  flushing ??= doFlush().finally(() => (flushing = null));
  return flushing;
}

async function upload(path: string, data: ArrayBuffer) {
  const sb = await client();
  const { error } = await sb.storage.from(BUCKET).upload(path, new Blob([data], { type: 'image/jpeg' }), { contentType: 'image/jpeg' });
  if (error && !/exist|duplicate/i.test(error.message)) throw error;
}

async function doFlush() {
  const { member } = await loadSettings();
  if (!member) return;
  for (const o of await db.outbox.orderBy('createdAt').toArray()) {
    try {
      const sb = await client();
      // Köat innan personen gick med igen: bilderna måste ligga under den nya inloggningen.
      const photos = o.photos.map((p) => ({ ...p, path: `${member.familyId}/${member.userId}/${p.path.split('/').pop()}` }));
      for (const p of photos) await upload(p.path, p.data);
      const { error } = await sb.from('posts').insert({ id: o.id, family_id: member.familyId, user_id: member.userId, kind: o.kind, title: o.title, stats: o.stats, text: o.text, photos: photos.map((p) => p.path), created_at: new Date(o.createdAt).toISOString() });
      if (error && error.code !== '23505') throw error;
      await db.outbox.delete(o.id);
      notify({ type: 'post', id: o.id });
    } catch (e) {
      await db.outbox.update(o.id, { error: (e as Error).message });
      return; // försöker igen när nätet är tillbaka
    }
  }
}

function notify(body: Record<string, string>) {
  void client()
    .then((sb) => sb.functions.invoke('notify', { body }))
    .catch(() => {});
}

export async function react(post: Post, emoji: Reaction, me: string): Promise<void> {
  const sb = await client();
  const has = post.reactions.some((r) => r.user_id === me && r.emoji === emoji);
  const { error } = has
    ? await sb.from('reactions').delete().match({ post_id: post.id, user_id: me, emoji })
    : await sb.from('reactions').insert({ post_id: post.id, user_id: me, emoji });
  if (error && error.code !== '23505') throw error;
  if (!has && post.user_id !== me) notify({ type: 'reaction', id: post.id, emoji });
}

export async function deletePost(post: Post): Promise<void> {
  const sb = await client();
  if (post.photos.length) {
    const { error } = await sb.storage.from(BUCKET).remove(post.photos);
    if (error) throw error;
  }
  const { error } = await sb.from('posts').delete().eq('id', post.id);
  if (error) throw error;
  await db.handled.filter((h) => h.postId === post.id).delete();
}

export async function addPhoto(post: Post, file: Blob): Promise<void> {
  const { member } = await loadSettings();
  if (!member) throw new NotMember();
  const path = `${member.familyId}/${member.userId}/${uid()}.jpg`;
  await upload(path, await (await shrink(file)).arrayBuffer());
  const { error } = await (await client()).from('posts').update({ photos: [...post.photos, path] }).eq('id', post.id);
  if (error) throw error;
}

// ---------------------------------------------------------------- Bilder

const urls = new Map<string, { url: string; until: number }>();
export function usePhotoUrl(path: string | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    let on = true;
    const hit = urls.get(path);
    if (hit && hit.until > Date.now()) setUrl(hit.url);
    else
      void client()
        .then((sb) => sb.storage.from(BUCKET).createSignedUrl(path, 3600))
        .then(({ data }) => {
          if (!data) return;
          urls.set(path, { url: data.signedUrl, until: Date.now() + 50 * 60_000 });
          if (on) setUrl(data.signedUrl);
        })
        .catch(() => {});
    return () => {
      on = false;
    };
  }, [path]);
  return url;
}

// ---------------------------------------------------------------- Profil

export interface ProfileData {
  runKm: number;
  count: number;
  minutes: number;
  longest: number;
  latest: Pick<Post, 'id' | 'title' | 'stats' | 'created_at'>[];
}
export function summarize(posts: Pick<Post, 'id' | 'kind' | 'title' | 'stats' | 'created_at'>[]): ProfileData {
  const runs = posts.filter((p) => p.kind === 'lop' || p.kind === 'springga').map((p) => p.stats.km ?? 0);
  return {
    runKm: runs.reduce((a, b) => a + b, 0),
    longest: Math.max(0, ...runs),
    count: posts.filter((p) => p.stats.counts !== false).length,
    minutes: posts.reduce((a, p) => a + (p.stats.minutes ?? 0), 0),
    latest: posts.slice(0, 3),
  };
}
export async function fetchProfile(userId: string): Promise<ProfileData> {
  const { data, error } = await (await client())
    .from('posts')
    .select('id, kind, title, stats, created_at')
    .eq('user_id', userId)
    .gte('stats->>date', `${today().slice(0, 4)}-01-01`)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) throw error;
  return summarize(data as Post[]);
}
