/**
 * Veckoavstämning: sammanfattar en vecka (löpning, gym, mat, vikt, tillskott) och ger
 * några korta råd. Ren logik – testad i review.test.ts. Gränserna står i config (REVIEW).
 */
import { BODY, REVIEW } from '../plan/config';
import { num } from '../lib/format';

export interface ReviewInput {
  /** Är veckan avslutad (söndagen passerad)? Annars "hittills". */
  complete: boolean;
  /** Dagar som passerat i veckan (1–7). */
  daysPassed: number;
  run: { kmDone: number; kmTarget: number | null; done: number; planned: number; longPlanned: boolean; longDone: boolean };
  gym: { done: number; planned: number };
  swims: number;
  /** En rad per passerad dag. */
  food: { date: string; kcal: number; protein: number; target: number; logged: boolean }[];
  weight: { avg: number | null; prevAvg: number | null; target: number };
  supplements: { kreatin: number; magnesium: number };
}

export interface Review {
  food: { daysLogged: number; avgKcal: number | null; avgTarget: number | null; diff: number | null; proteinDays: number; avgProtein: number | null };
  weight: { avg: number | null; change: number | null; vsCurve: number | null };
  tips: { tone: 'good' | 'warn' | 'info'; text: string }[];
}

export function buildReview(i: ReviewInput): Review {
  const logged = i.food.filter((d) => d.logged);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  const avgKcal = avg(logged.map((d) => d.kcal));
  const avgTarget = avg(logged.map((d) => d.target));
  const diff = avgKcal != null && avgTarget != null ? Math.round(avgKcal - avgTarget) : null;
  const proteinDays = logged.filter((d) => d.protein >= BODY.proteinMinG).length;
  const change = i.weight.avg != null && i.weight.prevAvg != null ? i.weight.avg - i.weight.prevAvg : null;
  const vsCurve = i.weight.avg != null ? i.weight.avg - i.weight.target : null;

  const tips: Review['tips'] = [];
  const R = REVIEW;

  // Mat och vikt – det viktigaste för att gå upp.
  if (logged.length < Math.min(R.minLoggedDays, i.daysPassed)) {
    tips.push({ tone: 'info', text: `Mat loggad ${logged.length} av ${i.daysPassed} dagar – ju fler dagar, desto säkrare blir avstämningen.` });
  }
  if (diff != null && diff <= -R.kcalUnderWarn) {
    tips.push({ tone: 'warn', text: `Du åt i snitt ${num(Math.abs(diff), 0)} kcal under målet. Att nå kalorimålet är det som avgör om vikten går upp – lägg till ett mellanmål.` });
  }
  if (vsCurve != null && vsCurve <= -R.curveMarginKg) {
    if (diff != null && diff > -R.kcalUnderWarn) {
      tips.push({ tone: 'warn', text: `Vikten ligger ${num(Math.abs(vsCurve), 1)} kg under målkurvan trots att du når kalorimålet – höj överskottet med ca ${BODY.kcalRaise} kcal (Mer → Mat).` });
    } else if (diff == null) {
      tips.push({ tone: 'warn', text: `Vikten ligger ${num(Math.abs(vsCurve), 1)} kg under målkurvan.` });
    }
  } else if (vsCurve != null && vsCurve >= R.overCurveKg) {
    tips.push({ tone: 'info', text: `Vikten ligger ${num(vsCurve, 1)} kg över målkurvan – du kan sänka överskottet något om du vill hålla takten.` });
  }
  if (logged.length >= 3 && proteinDays < Math.min(R.proteinDaysGood, logged.length)) {
    tips.push({ tone: 'warn', text: `Protein nått ${proteinDays} av ${logged.length} loggade dagar. Lägg en proteinkälla (kvarg, kyckling, ägg) i en måltid till.` });
  }

  // Träning – bara när veckan är slut, annars är det bara "hittills".
  if (i.complete && i.run.kmTarget && i.run.kmDone < i.run.kmTarget * R.kmShareWarn) {
    tips.push({ tone: 'warn', text: `Du sprang ${num(i.run.kmDone, 1)} av ${num(i.run.kmTarget, 0)} km.` });
  }
  if (i.complete && i.run.longPlanned && !i.run.longDone) tips.push({ tone: 'warn', text: 'Långpasset blev inte av – det är veckans viktigaste löppass inför Varvet.' });
  if (i.complete && i.gym.planned && i.gym.done < i.gym.planned) tips.push({ tone: 'info', text: `${i.gym.done} av ${i.gym.planned} gympass.` });

  if (!tips.some((t) => t.tone === 'warn') && i.complete && logged.length >= R.minLoggedDays) {
    tips.unshift({ tone: 'good', text: 'Bra vecka – allt i fas. Kör samma upplägg nästa vecka.' });
  }

  return {
    food: { daysLogged: logged.length, avgKcal: avgKcal == null ? null : Math.round(avgKcal), avgTarget: avgTarget == null ? null : Math.round(avgTarget), diff, proteinDays, avgProtein: avg(logged.map((d) => d.protein)) },
    weight: { avg: i.weight.avg, change, vsCurve },
    tips,
  };
}
