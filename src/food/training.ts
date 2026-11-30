/** Hämtar träningen (loggad + planerad) som påverkar dagens kalorimål. */
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { getWeekPlan, weekIndexForDate } from '../engine/planGenerator';
import { movingAverage } from '../engine/bodyweight';
import { addDays, today as todayFn } from '../lib/dates';
import { num } from '../lib/format';
import { BODY, FOOD } from '../plan/config';
import type { AppSettings } from '../plan/settings';
import { avgTrainingKcal, energyTarget, gymKcal, runKcal, swimKcal, type EnergyTarget, type TrainingItem } from './energy';

/** Kroppsvikt för kaloriuppskattningen: 7-dagarsmedel, annars senaste invägning, annars startvikten. */
async function bodyKg(date: string): Promise<number> {
  const w = await db.weighIns.toArray();
  return movingAverage(w, date) ?? [...w].sort((a, b) => a.date.localeCompare(b.date)).pop()?.kg ?? BODY.startKg;
}

/** Loggad träning per dag i ett datumintervall (kcal). */
export async function trainingByDate(from: string, to: string, kg: number): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  const add = (d: string, k: number) => m.set(d, (m.get(d) ?? 0) + k);
  for (const r of await db.runs.where('date').between(from, to, true, true).toArray()) add(r.date, runKcal(r.distanceKm, kg));
  for (const g of await db.gymSessions.where('date').between(from, to, true, true).toArray()) if (g.status === 'done') add(g.date, gymKcal());
  for (const s of await db.swims.where('date').between(from, to, true, true).toArray()) add(s.date, swimKcal(s.durationSec / 60));
  return m;
}

/** Dagens träning: det som är loggat plus planerade pass som inte är gjorda än (bara för idag och framåt). */
export async function trainingItems(date: string, settings: AppSettings, kg: number): Promise<TrainingItem[]> {
  const items: TrainingItem[] = [];
  const runs = await db.runs.where('date').equals(date).toArray();
  const gym = (await db.gymSessions.where('date').equals(date).toArray()).filter((g) => g.status === 'done');
  const swims = await db.swims.where('date').equals(date).toArray();
  for (const r of runs) items.push({ kind: 'run', label: `Löpning ${num(r.distanceKm, 1)} km`, kcal: runKcal(r.distanceKm, kg) });
  for (const g of gym) items.push({ kind: 'gym', label: g.title.replace(' ⌚', ''), kcal: gymKcal() });
  for (const s of swims) items.push({ kind: 'swim', label: `Simning ${Math.round(s.durationSec / 60)} min`, kcal: swimKcal(s.durationSec / 60) });

  if (date >= todayFn()) {
    const week = getWeekPlan(weekIndexForDate(date), settings);
    const weekIdx = weekIndexForDate(date);
    const doneRunKeys = new Set((await db.runs.where('weekIndex').equals(weekIdx).toArray()).map((r) => r.plannedKey));
    const doneGymKeys = new Set((await db.gymSessions.where('weekIndex').equals(weekIdx).toArray()).filter((g) => g.status === 'done').map((g) => g.plannedKey));
    for (const s of week.sessions) {
      if (s.date !== date || s.optional) continue;
      if (s.kind === 'run' && s.run && !doneRunKeys.has(s.key)) items.push({ kind: 'run', label: `${s.title} ${num(s.run.km, 1)} km`, kcal: runKcal(s.run.km, kg), planned: true });
      if (s.kind === 'gym' && !doneGymKeys.has(s.key)) items.push({ kind: 'gym', label: s.title, kcal: gymKcal(), planned: true });
    }
  }
  return items;
}

export interface DayEnergy extends EnergyTarget {
  items: TrainingItem[];
}

/** Kalorimål för en dag, justerat efter träning (eller Garmin-förbrukning om den är ifylld). */
export async function dayEnergy(date: string, settings: AppSettings, burned?: number | null): Promise<DayEnergy> {
  const kg = await bodyKg(date);
  const items = await trainingItems(date, settings, kg);
  const hist = await trainingByDate(addDays(date, -FOOD.exercise.avgWindowDays), addDays(date, -1), kg);
  const t = energyTarget(settings, burned, items.reduce((a, i) => a + i.kcal, 0), avgTrainingKcal(hist, date));
  return { ...t, items };
}

/** Mål för flera dagar (för 7-dagarsvyn och veckoavstämningen). */
export async function targetsForDays(dates: string[], settings: AppSettings): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const burned = new Map((await db.foodDays.bulkGet(dates)).filter((x) => !!x).map((x) => [x!.date, x!.burnedKcal]));
  for (const d of dates) out.set(d, (await dayEnergy(d, settings, burned.get(d))).target);
  return out;
}

export function useDayEnergy(date: string, settings: AppSettings, burned?: number | null): DayEnergy | undefined {
  return useLiveQuery(
    () => dayEnergy(date, settings, burned),
    [date, burned, settings.maintenanceKcal, settings.surplusKcal, settings.adjustForTraining, settings.dayOverrides, settings.missedWeeks],
  );
}
