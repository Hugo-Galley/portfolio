// The visitor's Wrapped carries its commit dates in UTC: hours, weekdays and persona are
// computed here, in the chosen time zone (Intl handles summer time).
import { hourHistogram, weekdayHistogram, persona } from '../../scripts/wrapped/stats.mjs';

const WEEKDAY = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
const formatters = new Map();

function formatter(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(timeZone, new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23', weekday: 'short' }));
  }
  return formatters.get(timeZone);
}

// '2026-07-01T21:30:00Z' in 'Europe/Paris' -> { hour: 23, weekday: 2 } (0 = Monday)
export function localParts(iso, timeZone) {
  const parts = Object.fromEntries(formatter(timeZone).formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return { hour: Number(parts.hour) % 24, weekday: WEEKDAY[parts.weekday] };
}

export function withHours(data, timeZone) {
  if (!Array.isArray(data.commitDates)) return data;
  if (data.commitDates.length === 0) return { ...data, timeZone };
  const commits = data.commitDates.map((d) => localParts(d, timeZone));
  return { ...data, timeZone, hours: hourHistogram(commits), weekdays: weekdayHistogram(commits), persona: persona(commits) };
}

export const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function timeZones(current) {
  const all = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return [...new Set([current, 'UTC', ...all])].sort();
}
