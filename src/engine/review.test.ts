import { describe, expect, it } from 'vitest';
import { buildReview, type ReviewInput } from './review';

const day = (kcal: number, protein: number, target = 3500, logged = true) => ({ date: '', kcal, protein, target, logged });
const base: ReviewInput = {
  complete: true,
  daysPassed: 7,
  run: { kmDone: 30, kmTarget: 30, done: 3, planned: 3, longPlanned: true, longDone: true },
  gym: { done: 3, planned: 3 },
  swims: 0,
  food: Array.from({ length: 7 }, () => day(3550, 150)),
  weight: { avg: 74.4, prevAvg: 74.1, target: 74.3 },
  supplements: { kreatin: 7, magnesium: 6 },
};

describe('veckoavstämning', () => {
  it('bra vecka', () => {
    const r = buildReview(base);
    expect(r.tips[0]).toMatchObject({ tone: 'good' });
    expect(r.food).toMatchObject({ daysLogged: 7, avgKcal: 3550, avgTarget: 3500, diff: 50, proteinDays: 7 });
    expect(r.weight.change).toBeCloseTo(0.3);
  });
  it('åt för lite → råd om mat', () => {
    const r = buildReview({ ...base, food: Array.from({ length: 7 }, () => day(3100, 150)) });
    expect(r.tips.some((t) => t.tone === 'warn' && t.text.includes('400 kcal under målet'))).toBe(true);
  });
  it('under kurvan trots att målet nås → höj överskottet', () => {
    const r = buildReview({ ...base, weight: { avg: 73.8, prevAvg: 73.8, target: 74.3 } });
    expect(r.tips.some((t) => t.text.includes('höj överskottet'))).toBe(true);
  });
  it('missat långpass och för få km', () => {
    const r = buildReview({ ...base, run: { kmDone: 18, kmTarget: 30, done: 2, planned: 3, longPlanned: true, longDone: false } });
    expect(r.tips.map((t) => t.text)).toEqual(expect.arrayContaining(['Du sprang 18 av 30 km.', expect.stringContaining('Långpasset')]));
  });
  it('pågående vecka: inga träningsråd än', () => {
    const r = buildReview({ ...base, complete: false, daysPassed: 3, food: base.food.slice(0, 3), run: { ...base.run, kmDone: 8, longDone: false } });
    expect(r.tips.some((t) => t.text.includes('sprang') || t.text.includes('Långpass'))).toBe(false);
  });
  it('få loggade dagar', () => {
    const r = buildReview({ ...base, food: [day(3500, 150), day(3500, 150), ...Array.from({ length: 5 }, () => day(0, 0, 3500, false))] });
    expect(r.tips[0].text).toContain('Mat loggad 2 av 7 dagar');
  });
});
