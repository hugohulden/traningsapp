/** Det enda i familjedelen som är eget för den här appen: vem den är och vilka pass som går att dela. */
import { db } from '../db/db';
import { getExercise } from '../engine/gymPlan';
import { addDays, today } from '../lib/dates';
import { num } from '../lib/format';
import type { GymSessionRec, RunRec, SwimRec } from '../db/db';
import type { ShareItem } from './store';

export const APP = 'hugo';
export const DEFAULT_NAME = 'Hugo';
export const DEFAULT_COLOR = '#2E7D4F';
export const GOAL_HINT = 'Tränar mot Göteborgsvarvet';

/** Publika värden: behörigheterna sitter i databasen. Lägg aldrig familjekod eller hemliga nycklar här. */
export const SUPABASE_URL = 'https://oezvihgasldovuadasjp.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_RDqF41Y8w2UkqswkhDnlbQ_1BVfMD5H';

const RUN: Record<RunRec['category'], string> = { lugn: 'Lugn löpning', extra: 'Löpning', lang: 'Långpass', kvalitet: 'Kvalitetspass', test: 'Testlopp', lopp: 'Lopp' };
const mins = (sec: number) => (sec > 0 ? { minutes: Math.max(1, Math.round(sec / 60)) } : {});

export const runItem = (r: RunRec): ShareItem => ({ id: `lop:${r.id}`, kind: 'lop', title: RUN[r.category], stats: { date: r.date, km: Math.round(r.distanceKm * 100) / 100, ...mins(r.durationSec) } });
export const swimItem = (w: SwimRec): ShareItem => ({ id: `sim:${w.id}`, kind: 'sim', title: w.pool === 'oppet' ? 'Simning i öppet vatten' : 'Simning', stats: { date: w.date, meters: w.distanceM, ...mins(w.durationSec) } });
export function gymItem(g: GymSessionRec): ShareItem {
  const done = g.exercises.map((e) => ({ e, sets: e.sets.filter((s) => s.done) })).filter((x) => x.sets.length);
  const pr = done.flatMap(({ e, sets }) => sets.filter((s) => s.pr && s.weight).map((s) => ({ name: getExercise(e.exerciseId)?.name, kg: s.weight!, reps: s.reps }))).find((x) => x.name);
  const sec = g.finishedAt ? (g.finishedAt - g.startedAt) / 1000 : 0;
  return {
    id: `gym:${g.id}`,
    kind: 'styrka',
    title: g.title,
    // Ett pass som glömts öppet över natten ska inte delas som 14 timmar.
    stats: { date: g.date, ...(sec < 4 * 3600 ? mins(sec) : {}), exercises: done.length, sets: done.reduce((a, x) => a + x.sets.length, 0), ...(pr ? { highlight: `Nytt rekord: ${pr.name} ${num(pr.kg)} kg × ${pr.reps}` } : {}) },
  };
}

/** Gjorda pass de senaste sju dagarna, nyast först. Även de som kommit in från klockan. */
export async function recentItems(): Promise<ShareItem[]> {
  const from = addDays(today(), -6);
  const [g, r, s] = await Promise.all([
    db.gymSessions.where('date').aboveOrEqual(from).toArray(),
    db.runs.where('date').aboveOrEqual(from).toArray(),
    db.swims.where('date').aboveOrEqual(from).toArray(),
  ]);
  return [...g.filter((x) => x.status === 'done').map(gymItem).filter((x) => x.stats.sets), ...r.map(runItem), ...s.map(swimItem)].sort((a, b) => b.stats.date.localeCompare(a.stats.date));
}
