// calendarUtils.js
// WeekFlow
// Author: Andrei Ando

import { getWeekStart, toDateKey } from './weekUtils';

export const EVENT_COLORS = ['#FF3B30', '#FF9500', '#FFD60A', '#34C759', '#0A84FF', '#AF52DE'];
export const DEFAULT_COLOR = '#0A84FF';

// Stored colours stay the same. Light mode shows slightly deeper tones.
const LIGHT_TONES = {
  '#FF3B30': '#D63A32',
  '#FF9500': '#D98200',
  '#FFD60A': '#CFA500',
  '#34C759': '#2BA24A',
  '#0A84FF': '#1F6FDB',
  '#AF52DE': '#9344C2',
};
export const eventColor = (hex, isDark) => (isDark ? hex : LIGHT_TONES[hex] || hex);
/** Soft background tint behind an event row */
export const eventTint = (hex, isDark) => `${eventColor(hex, isDark)}${isDark ? '26' : '14'}`;

/** "2027-06-10" -> local Date at midnight */
export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

/** Moves by whole months, keeping the day number where possible */
export function addMonths(date, n) {
  const d = new Date(date.getFullYear(), date.getMonth() + n, 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(date.getDate(), last));
  return d;
}

/** Monday-first grid of whole weeks covering the month of `date` */
export function monthGrid(date) {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  let d = getWeekStart(first);
  const cells = [];
  do {
    for (let i = 0; i < 7; i++) {
      cells.push(addDays(d, i));
    }
    d = addDays(d, 7);
  } while (d <= last);
  return cells;
}

/** All-day first, then by start time, then title */
export function compareEvents(a, b) {
  return (
    Number(!!b.allDay) - Number(!!a.allDay) ||
    (a.start || '').localeCompare(b.start || '') ||
    (a.title || '').localeCompare(b.title || '')
  );
}

export function eventsOn(events, dateKey) {
  return expandEvents(events, dateKey, dateKey).sort(compareEvents);
}

// ---- Repeating events ----
// A series is one stored event with repeat set to daily, weekly, monthly or yearly.
//   date         first occurrence
//   repeatUntil  last allowed date, or null for no end
//   skip         dates (original occurrence dates) that were deleted
//   overrides    { "YYYY-MM-DD": { ...changed fields } } for edited single occurrences
// Weekly keeps the weekday, monthly the day number (clamped to the month end),
// yearly the day and month (29 Feb becomes 28 Feb).

export const REPEAT_OPTIONS = [
  { value: '', label: 'Never' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month' },
  { value: 'yearly', label: 'Every year' },
];
const REPEAT_LABELS = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' };
export const repeatLabel = (ev) => REPEAT_LABELS[ev.repeat] || '';

/** Original occurrence dates of an event between two keys (inclusive) */
export function seriesDates(ev, fromKey, toKey) {
  const out = [];
  if (!ev.repeat) {
    if (ev.date >= fromKey && ev.date <= toKey) out.push(ev.date);
    return out;
  }
  const lastKey = ev.repeatUntil && ev.repeatUntil < toKey ? ev.repeatUntil : toKey;
  const from = fromKey > ev.date ? fromKey : ev.date;
  if (from > lastKey) return out;
  const start = parseKey(ev.date);
  if (ev.repeat === 'daily' || ev.repeat === 'weekly') {
    const step = ev.repeat === 'daily' ? 1 : 7;
    const diff = Math.round((parseKey(from) - start) / 86400000);
    const n = Math.ceil(diff / step);
    for (let d = addDays(start, n * step); toDateKey(d) <= lastKey; d = addDays(d, step)) {
      out.push(toDateKey(d));
    }
  } else {
    const per = ev.repeat === 'monthly' ? 1 : 12;
    const f = parseKey(from);
    const months = (f.getFullYear() - start.getFullYear()) * 12 + f.getMonth() - start.getMonth();
    for (let k = Math.max(0, Math.floor(months / per) - 1); k < 5000; k++) {
      const key = toDateKey(addMonths(start, k * per));
      if (key > lastKey) break;
      if (key >= from) out.push(key);
    }
  }
  return out;
}

/**
 * Turns stored events into the occurrences shown between two keys.
 * A one-off event is returned as it is. An occurrence of a series is a copy
 * with date set to the day shown, occDate the original date and series the stored event.
 */
export function expandEvents(events, fromKey, toKey) {
  const out = [];
  events.forEach((ev) => {
    if (!ev.repeat) {
      if (ev.date >= fromKey && ev.date <= toKey) out.push(ev);
      return;
    }
    const skip = new Set(ev.skip || []);
    const ov = ev.overrides || {};
    const dates = new Set(seriesDates(ev, fromKey, toKey));
    // an occurrence moved into this range from a date outside it
    Object.keys(ov).forEach((d) => {
      if (d >= ev.date && (!ev.repeatUntil || d <= ev.repeatUntil)) dates.add(d);
    });
    dates.forEach((d) => {
      if (skip.has(d)) return;
      const o = ov[d] || {};
      const shown = o.date || d;
      if (shown < fromKey || shown > toKey) return;
      out.push({ ...ev, ...o, id: ev.id, date: shown, occDate: d, series: ev });
    });
  });
  return out;
}

/** The next occurrence of a series (or the last one if it has ended), for search results */
export function seriesRepresentative(ev, todayStr) {
  if (!ev.repeat) return ev;
  const t = parseKey(todayStr);
  const byDate = (a, b) => a.date.localeCompare(b.date);
  const next = expandEvents([ev], todayStr, toDateKey(addDays(t, 800))).sort(byDate)[0];
  if (next) return next;
  const past = expandEvents([ev], toDateKey(addDays(t, -800)), toDateKey(addDays(t, -1))).sort(byDate);
  return past[past.length - 1] || { ...ev, occDate: ev.date, series: ev };
}

/**
 * Events whose title or notes contain every word typed (any order, any case).
 * Returns [] for an empty query.
 */
export function searchEvents(events, query) {
  const words = (query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return events.filter((e) => {
    if (e.feed === 'waste') return false; // bin collections stay out of search
    const text = `${e.title || ''} ${e.notes || ''}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** "All day", "09:00 - 10:30" or "09:00" */
export function timeLabel(ev) {
  if (ev.allDay) return 'All day';
  if (ev.start && ev.end && ev.end !== ev.start) return `${ev.start} - ${ev.end}`;
  return ev.start || '';
}

/** Title used for the task made from an event */
export function eventTaskTitle(ev) {
  return !ev.allDay && ev.start ? `${ev.start} ${ev.title}` : ev.title;
}

// One-off events: ev_<eventId>. An occurrence of a series: ev_<eventId>_<occurrence date>.
export const eventTaskId = (eventId, occDate) => (occDate ? `ev_${eventId}_${occDate}` : `ev_${eventId}`);
/** The event id a task id belongs to (drops the ev_ prefix and any date suffix) */
export const eventIdOfTask = (taskId) => taskId.slice(3).replace(/_\d{4}-\d{2}-\d{2}$/, '');
export const isEventTask = (task) => typeof task.id === 'string' && task.id.startsWith('ev_');
