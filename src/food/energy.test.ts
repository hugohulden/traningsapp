import { describe, expect, it } from 'vitest';
import { avgTrainingKcal, energyTarget, runKcal } from './energy';

const s = { maintenanceKcal: 3100, surplusKcal: 400, adjustForTraining: true };

describe('träningsjusterat kalorimål', () => {
  it('löpning ≈ 1 kcal per kg och km', () => expect(runKcal(20, 74)).toBe(1480));
  it('snitt per dag över 28 dagar', () => {
    const m = new Map([['2026-11-29', 1480], ['2026-11-26', 700], ['2026-11-24', 600]]);
    expect(avgTrainingKcal(m, '2026-11-30')).toBe(99); // 2780 / 28
  });
  it('långpassdag ger högre mål', () => expect(energyTarget(s, null, 1480, 380)).toMatchObject({ target: 4600, adjust: 1100, source: 'traning' }));
  it('vilodag ger något lägre mål', () => expect(energyTarget(s, null, 0, 380).target).toBe(3120));
  it('en vecka med snitträning blir i snitt underhåll + överskott', () => {
    const days = [1480, 0, 600, 0, 700, 0, 0];
    const avg = Math.round(days.reduce((a, b) => a + b, 0) / 7);
    const mean = days.reduce((a, d) => a + energyTarget(s, null, d, avg).target, 0) / 7;
    expect(Math.round(mean)).toBe(3500);
  });
  it('Garmin-förbrukning ersätter allt (den räknar redan med träningen)', () => expect(energyTarget(s, 4200, 1480, 380)).toMatchObject({ target: 4600, adjust: 0, source: 'garmin' }));
  it('avstängd justering → standardmålet', () => expect(energyTarget({ ...s, adjustForTraining: false }, null, 1480, 380).target).toBe(3500));
});
