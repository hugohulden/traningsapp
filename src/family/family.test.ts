import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db as main } from '../db/db';
import { addDays, today } from '../lib/dates';
import { gymItem, recentItems, runItem } from './app';
import { share } from './feed';
import { db, saveSettings } from './store';

vi.mock('./client', () => ({ client: () => Promise.reject(new Error('inget nät')) }));

const run = (id: string, date: string) => ({ id, date, weekIndex: 1, plannedKey: null, category: 'lang' as const, distanceKm: 16.004, durationSec: 5900, avgHr: 150, rpe: 5, surface: 'ute' as const, notes: 'privat', name: 'Göteborg Löpning', source: 'intervals' as const, createdAt: 1 });
const gym = (id: string, hours: number) => ({
  id, date: today(), weekIndex: 1, plannedKey: null, template: 'A' as const, title: 'Gym A', deload: false, variant: 'normal' as const, status: 'done' as const, startedAt: 0, finishedAt: hours * 3600_000, notes: 'privat',
  exercises: [{ slotId: 'A1', exerciseId: 'knaboj', prescription: { sets: 3, repMin: 4, repMax: 6, rir: [2, 2] as [number, number] }, mode: 'normal' as const, target: { kind: 'start' as const, sets: [], rir: [2, 2] as [number, number], reason: '' }, sets: [{ weight: 80, reps: 5, done: true, pr: true }, { weight: 80, reps: 5, done: false }], warmups: [], notes: '', optional: false }],
});

beforeEach(async () => {
  await Promise.all([db.kv.clear(), db.outbox.clear(), db.handled.clear(), main.runs.clear(), main.gymSessions.clear()]);
});

describe('familjen', () => {
  it('delar bara siffrorna, aldrig puls, anteckning, ansträngning eller plats', () => {
    expect(runItem(run('a', '2026-12-28'))).toEqual({ id: 'lop:a', kind: 'lop', title: 'Långpass', stats: { date: '2026-12-28', km: 16, minutes: 98 } });
    expect(gymItem(gym('g', 1)).stats).toEqual({ date: today(), minutes: 60, exercises: 1, sets: 1, highlight: 'Nytt rekord: Knäböj (skivstång) 80 kg × 5' });
  });
  it('ett pass som glömts öppet delas utan tid', () => expect(gymItem(gym('g', 14)).stats.minutes).toBeUndefined());
  it('visar bara de senaste sju dagarna, nyast först', async () => {
    await main.runs.bulkPut([run('gammal', addDays(today(), -7)), run('b', addDays(today(), -2)), run('c', today())]);
    expect((await recentItems()).map((x) => x.id)).toEqual(['lop:c', 'lop:b']);
  });
  it('köar utan nät och delar inte samma pass två gånger', async () => {
    await saveSettings({ member: { userId: 'u', familyId: 'f' } });
    expect(await share(runItem(run('a', today())), ' hej ', [])).toBe('köad');
    expect(await db.outbox.toArray()).toMatchObject([{ kind: 'lop', text: 'hej' }]);
    expect((await db.handled.get('lop:a'))?.postId).toBe((await db.outbox.toArray())[0].id);
  });
});
