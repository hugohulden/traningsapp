/**
 * Kalorimål justerat efter träning. Ren logik – testad i energy.test.ts.
 *
 * Underhållet är Garmins snitt av total förbrukning, och det snittet innehåller redan din
 * vanliga träning. Därför: mål = underhåll − snittträning per dag + dagens träning + överskott.
 * Över en vecka blir det i snitt underhåll + överskott, men mer på hårda dagar och mindre på vilodagar.
 */
import { FOOD } from '../plan/config';
import { addDays } from '../lib/dates';

export interface TrainingItem {
  kind: 'run' | 'gym' | 'swim';
  label: string;
  kcal: number;
  /** Planerat men inte loggat än (räknas med så att målet stämmer redan på morgonen). */
  planned?: boolean;
}

const E = FOOD.exercise;

export function runKcal(km: number, kg: number): number {
  return Math.round(km * kg * E.runKcalPerKgKm);
}
export function gymKcal(): number {
  return E.gymKcalPerSession;
}
export function swimKcal(minutes: number): number {
  return Math.round(minutes * E.swimKcalPerMin);
}

/** Snitt träningskalorier per dag för dagarna före `date` (fönster 28 dagar). */
export function avgTrainingKcal(byDate: Map<string, number>, date: string, window = E.avgWindowDays): number {
  let sum = 0;
  for (let i = 1; i <= window; i++) sum += byDate.get(addDays(date, -i)) ?? 0;
  return Math.round(sum / window);
}

export interface EnergyTarget {
  target: number;
  /** Del av målet som kommer från träningen (kan vara negativ på vilodagar). */
  adjust: number;
  todayKcal: number;
  avgKcal: number;
  source: 'garmin' | 'traning' | 'standard';
}

export function energyTarget(
  s: { maintenanceKcal: number; surplusKcal: number; adjustForTraining: boolean },
  burnedKcal: number | null | undefined,
  todayKcal: number,
  avgKcal: number,
): EnergyTarget {
  if (burnedKcal && burnedKcal > 0) return { target: Math.round(burnedKcal + s.surplusKcal), adjust: 0, todayKcal, avgKcal, source: 'garmin' };
  if (!s.adjustForTraining) return { target: Math.round(s.maintenanceKcal + s.surplusKcal), adjust: 0, todayKcal, avgKcal, source: 'standard' };
  const adjust = todayKcal - avgKcal;
  return { target: Math.round(s.maintenanceKcal + adjust + s.surplusKcal), adjust, todayKcal, avgKcal, source: 'traning' };
}
