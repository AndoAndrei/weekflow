// reminderUtils.js
// WeekFlow
// Author: Andrei Ando
//
// Reminder lead times and the exact send time (a number of milliseconds, UTC).
// The time is worked out here from this device's local clock, so the Worker
// never has to deal with time zones. All-day events count from 09:00.

import { expandEvents, addDays } from './calendarUtils';
import { toDateKey } from './weekUtils';

export const REMIND_OPTIONS = [
  { value: '', label: 'None' },
  { value: '0', label: 'At time of event' },
  { value: '5', label: '5 minutes before' },
  { value: '10', label: '10 minutes before' },
  { value: '15', label: '15 minutes before' },
  { value: '30', label: '30 minutes before' },
  { value: '60', label: '1 hour before' },
  { value: '1440', label: '1 day before' },
];

// New events start with this reminder (minutes before). Existing events keep theirs.
export const DEFAULT_REMIND = 30;

export function reminderSendAt(ev) {
  if (ev.remind == null) return null;
  const [y, m, d] = ev.date.split('-').map(Number);
  const [hh, mm] = ev.allDay ? [9, 0] : (ev.start || '09:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm).getTime() - ev.remind * 60000;
}

function leadText(min) {
  if (min === 0) return 'Now';
  if (min < 60) return `In ${min} min`;
  if (min === 60) return 'In 1 hour';
  if (min === 1440) return 'Tomorrow';
  return `In ${min} min`;
}

export function reminderBody(ev) {
  return `${leadText(ev.remind)} · ${ev.allDay ? 'all day' : ev.start}`;
}

// ---- Repeating events ----
// A series gets one reminder doc per upcoming occurrence, the next REMINDERS_AHEAD of them.
// Doc id: {uid}_{eventId}_{occurrence date}. A one-off event keeps {uid}_{eventId}.
// The app tops these up whenever it opens, so a series never runs dry while it is used.

export const REMINDERS_AHEAD = 14;

/** The id part after "{uid}_" for a reminder doc */
export const reminderKey = (eventId, occDate) => (occDate ? `${eventId}_${occDate}` : eventId);

/** The next occurrences of a series that still have a reminder to send */
export function upcomingReminders(ev, now = Date.now(), count = REMINDERS_AHEAD) {
  if (!ev || !ev.repeat || ev.remind == null) return [];
  const today = new Date(now);
  return expandEvents([ev], toDateKey(addDays(today, -1)), toDateKey(addDays(today, 800)))
    .map((occ) => ({ key: reminderKey(ev.id, occ.occDate), occ, sendAt: reminderSendAt(occ) }))
    .filter((r) => r.sendAt != null && r.sendAt > now)
    .sort((a, b) => a.sendAt - b.sendAt)
    .slice(0, count);
}

/** Changes whenever something that affects a series' reminders changes */
export const reminderSig = (ev) => JSON.stringify([
  ev.title, ev.date, ev.allDay, ev.start, ev.end, ev.remind, ev.repeat, ev.repeatUntil,
  ev.skip || [], ev.overrides || {},
]);
