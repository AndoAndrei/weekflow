// quickAdd.js
// WeekFlow
// Author: Andrei Ando
//
// Turns a typed line like "Dentist Friday 3pm" into event fields.
// Uses chrono-node (English, UK date order). Only the first date or time
// found is used. Nothing is saved here, the form is just filled in.

import { en } from 'chrono-node';
import { toDateKey } from './weekUtils.js';

const GB = en.GB;

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// Words left dangling once the date text is cut out ("Dentist at", "on Friday")
const LEAD = /^\s*(at|on|from|by|for|@|-|,)\s+/i;
const TRAIL = /\s+(at|on|from|by|for|@|-|,)\s*$/i;

function tidyTitle(before, after) {
  let b = before.replace(TRAIL, ' ').trim();
  let a = after.replace(LEAD, ' ').trim();
  b = b.replace(/[\s,\-@]+$/, '');
  a = a.replace(/^[\s,\-@]+/, '');
  return `${b} ${a}`.replace(/\s+/g, ' ').trim();
}

/**
 * Returns { title, date, allDay, start, end, found }.
 * date is "YYYY-MM-DD" or null when no date or time was found.
 * start and end are "HH:MM" and only meaningful when allDay is false.
 */
export function parseQuickAdd(text, now = new Date()) {
  const raw = (text || '').trim();
  const empty = { title: raw, date: null, allDay: false, start: null, end: null, found: false };
  if (!raw) return empty;

  const results = GB.parse(raw, now, { forwardDate: true });
  const r = results[0];
  if (!r) return empty;

  const startDate = r.start.date();
  const timed = r.start.isCertain('hour');
  const out = {
    title: tidyTitle(raw.slice(0, r.index), raw.slice(r.index + r.text.length)) || raw,
    date: toDateKey(startDate),
    allDay: !timed,
    start: null,
    end: null,
    found: true,
  };

  if (timed) {
    out.start = hhmm(startDate);
    const endDate = r.end ? r.end.date() : null;
    if (endDate && toDateKey(endDate) === out.date && hhmm(endDate) > out.start) {
      out.end = hhmm(endDate);
    } else {
      // Default length is one hour, kept within the same day
      const plus = new Date(startDate.getTime() + 3600000);
      out.end = toDateKey(plus) === out.date ? hhmm(plus) : '23:59';
    }
  }
  return out;
}

/** Short text shown while typing, e.g. "Fri 11 Dec, 15:00 to 16:00" */
export function quickAddPreview(p) {
  if (!p.found) return '';
  const [y, m, d] = p.date.split('-').map(Number);
  const day = new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short',
  });
  return p.allDay ? `${day}, all day` : `${day}, ${p.start} to ${p.end}`;
}
