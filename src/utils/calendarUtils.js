// calendarUtils.js
// WeekFlow
// Author: Andrei Ando

import { getWeekStart } from './weekUtils';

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
  return events.filter((e) => e.date === dateKey).sort(compareEvents);
}

/**
 * Events whose title or notes contain every word typed (any order, any case).
 * Returns [] for an empty query.
 */
export function searchEvents(events, query) {
  const words = (query || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return events.filter((e) => {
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

export const eventTaskId = (eventId) => `ev_${eventId}`;
export const isEventTask = (task) => typeof task.id === 'string' && task.id.startsWith('ev_');
