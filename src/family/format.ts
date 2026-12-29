import { diffDays, today } from '../lib/dates';
import { num } from '../lib/format';
import type { PostStats } from './store';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const DAYS = ['sön', 'mån', 'tis', 'ons', 'tor', 'fre', 'lör'];
const two = (n: number) => String(n).padStart(2, '0');

/** "idag 10:42", "igår 18:10", "fre 08:15", "3 jan" */
export function when(iso: string, short = false): string {
  const d = new Date(iso);
  const n = diffDays(today(), `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`);
  const day = n <= 0 ? 'idag' : n === 1 ? 'igår' : n < 7 ? DAYS[d.getDay()] : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return short || n >= 7 ? day : `${day} ${two(d.getHours())}:${two(d.getMinutes())}`;
}
/** En dag utan klockslag. */
export const dayText = (date: string) => when(`${date}T12:00:00`, true);

export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
export const pace = (min: number, km: number) => {
  const sec = Math.round((min * 60) / km);
  return `${Math.floor(sec / 60)}:${two(sec % 60)}`;
};
export const clock = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}:${two(Math.round(min % 60))}` : `${Math.round(min)} min`);

export function statsText(s: PostStats): string {
  return [s.km && `${num(s.km)} km`, s.meters && `${thousands(s.meters)} m`, s.minutes && `${s.minutes} min`, s.exercises && `${s.exercises} ${s.exercises === 1 ? 'övning' : 'övningar'}`, s.sets && `${s.sets} set`].filter(Boolean).join(' · ');
}
