/** Veckoavstämning: löpning, gym, mat, vikt och tillskott för en vecka, med korta råd. */
import { useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useAppSettings, useNav } from '../App';
import { db } from '../db/db';
import { addDays, formatShort, today as todayFn } from '../lib/dates';
import { num } from '../lib/format';
import { weeklyAverages, targetKg } from '../engine/bodyweight';
import { buildReview, type Review } from '../engine/review';
import { displayWeek, weekStart } from '../engine/planGenerator';
import { sumNutrients } from '../food/engine';
import { targetsForDays } from '../food/training';
import { Card, Header, ProgressBar } from '../ui/ui';
import { isDone, weekPlan } from '../ui/hooks';
import { kcalStr } from '../food/ui/parts';
import { BODY } from '../plan/config';

export function ReviewScreen({ index: startIndex }: { index: number }) {
  const s = useAppSettings();
  const nav = useNav();
  const [index, setIndex] = useState(startIndex);
  const start = weekStart(index);
  const end = addDays(start, 6);
  const today = todayFn();

  const data = useLiveQuery(async () => {
    const w = weekPlan(index, s);
    const gym = (await db.gymSessions.where('weekIndex').equals(index).toArray()).filter((g) => g.status === 'done');
    const runs = await db.runs.where('weekIndex').equals(index).toArray();
    const swims = await db.swims.where('weekIndex').equals(index).toArray();
    const logs = { gym, runs, swims };
    const lastDay = today < end ? today : end;
    const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => d <= lastDay);
    const food = await db.foodLog.where('date').between(start, end, true, true).toArray();
    const targets = await targetsForDays(dates, s);
    const weighs = await db.weighIns.toArray();
    const supp = await db.supplements.where('date').between(start, end, true, true).toArray();

    const avgs = weeklyAverages(weighs);
    const thisW = avgs.find((a) => a.monday === start);
    const prevW = avgs.find((a) => a.monday === addDays(start, -7));
    const runSessions = w.sessions.filter((x) => x.kind === 'run' && !x.optional);
    const gymSessions = w.sessions.filter((x) => x.kind === 'gym' && !x.optional);
    const long = w.sessions.find((x) => x.key === 'long');

    const review = buildReview({
      complete: today > end,
      daysPassed: Math.max(1, dates.length),
      run: {
        kmDone: runs.reduce((a, r) => a + r.distanceKm, 0),
        kmTarget: w.kmTarget,
        done: runSessions.filter((x) => isDone(x, logs)).length,
        planned: runSessions.length,
        longPlanned: !!long,
        longDone: !!long && isDone(long, logs),
      },
      gym: { done: gym.length, planned: gymSessions.length },
      swims: swims.length,
      food: dates.map((d) => {
        const rows = food.filter((f) => f.date === d);
        const n = sumNutrients(rows.map((r) => r.n));
        return { date: d, kcal: n.kcal, protein: n.p, target: targets.get(d) ?? s.maintenanceKcal + s.surplusKcal, logged: rows.length > 0 };
      }),
      weight: { avg: thisW?.avg ?? null, prevAvg: prevW?.avg ?? null, target: thisW?.target ?? targetKg(addDays(start, 3)) },
      supplements: { kreatin: supp.filter((x) => x.kreatin).length, magnesium: supp.filter((x) => x.magnesium).length },
    });
    const sum: Summary = {
      review,
      days: dates.length,
      km: runs.reduce((a, r) => a + r.distanceKm, 0),
      kmTarget: w.kmTarget,
      runsDone: runSessions.length ? runSessions.filter((x) => isDone(x, logs)).length : runs.length,
      runsPlanned: runSessions.length,
      long: long ? (isDone(long, logs) ? 'klart' : 'ej') : null,
      gymDone: gym.length,
      gymPlanned: gymSessions.length,
      swims: swims.length,
      weighCount: thisW?.count ?? 0,
      kreatin: supp.filter((x) => x.kreatin).length,
      magnesium: supp.filter((x) => x.magnesium).length,
    };
    return sum;
  }, [index, s]);

  const complete = today > end;
  return (
    <div className="pb-10">
      <Header
        title={`Vecka ${displayWeek(index)}`}
        sub={complete ? 'Veckoavstämning' : 'Veckoavstämning · hittills'}
        onBack={() => nav.pop()}
      />
      <div className="flex items-center gap-2 px-4 pt-4">
        <button onClick={() => setIndex(index - 1)} className="h-11 w-11 rounded-2xl bg-panel2 text-2xl" aria-label="Föregående vecka">
          ‹
        </button>
        <div className="min-h-11 flex-1 content-center rounded-2xl bg-panel2 text-center text-sm font-semibold text-mute">
          {formatShort(start)}–{formatShort(end)}
        </div>
        <button onClick={() => setIndex(index + 1)} disabled={start > today} className="h-11 w-11 rounded-2xl bg-panel2 text-2xl disabled:opacity-30" aria-label="Nästa vecka">
          ›
        </button>
      </div>
      {data && <ReviewBody d={data} complete={complete} />}
    </div>
  );
}

interface Summary {
  review: Review;
  days: number;
  km: number;
  kmTarget: number | null;
  runsDone: number;
  runsPlanned: number;
  long: 'klart' | 'ej' | null;
  gymDone: number;
  gymPlanned: number;
  swims: number;
  weighCount: number;
  kreatin: number;
  magnesium: number;
}

function ReviewBody({ d, complete }: { d: Summary; complete: boolean }) {
  const r = d.review;
  return (
    <div className="space-y-3 p-4">
      {/* Råd först */}
      {r.tips.map((t, i) => (
        <div
          key={i}
          className={`rounded-2xl border p-3 text-sm ${t.tone === 'good' ? 'border-accent/40 bg-accent/10 text-accent' : t.tone === 'warn' ? 'border-warn/40 bg-warn/10 text-warn' : 'border-line bg-panel text-mute'}`}
        >
          {t.text}
        </div>
      ))}
      {!complete && <div className="rounded-2xl border border-line bg-panel p-3 text-sm text-mute">Veckan pågår – siffrorna gäller hittills, och råden om träningen kommer när den är slut.</div>}

      <Section title="Löpning" color="bg-run">
        <Row label="Km" value={`${num(d.km, 1)}${d.kmTarget ? ` / ${num(d.kmTarget, 0)}` : ''}`} />
        {d.kmTarget ? <ProgressBar tone="run" value={d.km} max={d.kmTarget} /> : null}
        <Row label="Pass" value={d.runsPlanned ? `${d.runsDone} / ${d.runsPlanned}` : String(d.runsDone)} />
        {d.long && <Row label="Långpass" value={d.long === 'klart' ? '✓ klart' : complete ? 'missat' : 'kvar'} tone={d.long === 'klart' ? 'good' : complete ? 'warn' : undefined} />}
      </Section>

      <Section title="Gym och simning" color="bg-accent">
        <Row label="Gympass" value={d.gymPlanned ? `${d.gymDone} / ${d.gymPlanned}` : String(d.gymDone)} />
        {d.swims > 0 && <Row label="Simpass" value={String(d.swims)} />}
      </Section>

      <Section title="Mat" color="bg-warn">
        <Row label="Loggade dagar" value={`${r.food.daysLogged} / ${d.days}`} />
        <Row
          label="Snitt kcal / mål"
          value={r.food.avgKcal != null ? `${kcalStr(r.food.avgKcal)} / ${kcalStr(r.food.avgTarget ?? 0)}` : '–'}
          note={r.food.diff != null ? `${r.food.diff >= 0 ? '+' : '−'}${kcalStr(Math.abs(r.food.diff))}` : undefined}
          tone={r.food.diff != null ? (r.food.diff >= -100 ? 'good' : 'warn') : undefined}
        />
        <Row label={`Protein ≥ ${BODY.proteinMinG} g`} value={`${r.food.proteinDays} / ${r.food.daysLogged} dagar`} />
        {r.food.avgProtein != null && <Row label="Snitt protein" value={`${num(r.food.avgProtein, 0)} g`} />}
      </Section>

      <Section title="Vikt" color="bg-swim">
        <Row label="Veckomedel" value={r.weight.avg != null ? `${num(r.weight.avg, 1)} kg` : 'ingen invägning'} note={d.weighCount ? `${d.weighCount} invägn.` : undefined} />
        <Row
          label="Mot förra veckan"
          value={r.weight.change != null ? `${r.weight.change >= 0 ? '+' : '−'}${num(Math.abs(r.weight.change), 1)} kg` : '–'}
          tone={r.weight.change != null ? (r.weight.change > 0 ? 'good' : 'warn') : undefined}
        />
        <Row label="Mot målkurvan" value={r.weight.vsCurve != null ? `${r.weight.vsCurve >= 0 ? '+' : '−'}${num(Math.abs(r.weight.vsCurve), 1)} kg` : '–'} />
      </Section>

      <Section title="Tillskott" color="bg-mute">
        <Row label="Kreatin" value={`${d.kreatin} / ${d.days} dagar`} />
        <Row label="Magnesium" value={`${d.magnesium} / ${d.days} dagar`} />
      </Section>
    </div>
  );
}

function Section({ title, color, children }: { title: string; color: string; children: ReactNode }) {
  return (
    <Card className="relative isolate overflow-hidden">
      <div className={`absolute -z-10 inset-y-0 left-0 w-1 ${color}`} />
      <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-mute">{title}</div>
      <div className="space-y-2">{children}</div>
    </Card>
  );
}

function Row({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: 'good' | 'warn' }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-sm text-mute">{label}</span>
      <span className="text-right">
        <span className={`font-semibold ${tone === 'good' ? 'text-accent' : tone === 'warn' ? 'text-warn' : ''}`}>{value}</span>
        {note && <span className={`ml-2 text-xs ${tone === 'good' ? 'text-accent' : tone === 'warn' ? 'text-warn' : 'text-mute'}`}>{note}</span>}
      </span>
    </div>
  );
}
