// quickAdd.js
// WeekFlow
// Author: Andrei Ando
//
// Turns a typed line like "Dentist Friday 3pm" into event fields.
// Uses chrono-node (English, UK date order). Only the first date or time
// found is used. Also understands repeats ("daily", "every Monday", "monthly") and
// a reminder ("remind me 1 hour before"). Nothing is saved here, the form is just filled in.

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
function parseDate(text, now) {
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

// ---- Repeats and reminders ----
const WEEKDAY = '(mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)';
const REPEAT_WORDS = {
  day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly',
  daily: 'daily', weekly: 'weekly', monthly: 'monthly', yearly: 'yearly', annually: 'yearly',
};
const REMIND_RE = new RegExp(
  '\\bremind(?:er)?(?:\\s+me)?\\s+(?:'
  + '(half an hour|(\\d+|an?|one)\\s*(min(?:ute)?s?|h(?:ours?|rs?)?|days?))\\s+before'
  + '|(at\\s+the\\s+time|at\\s+time|on\\s+time)'
  + '|(the\\s+day\\s+before)'
  + ')',
  'i'
);
const ALLOWED_REMIND = [0, 5, 10, 15, 30, 60, 1440]; // matches the Reminder choices in the form

function reminderMinutes(m) {
  if (m[4]) return 0;
  if (m[5]) return 1440;
  if (/half/i.test(m[1])) return 30;
  const n = /^\d+$/.test(m[2]) ? parseInt(m[2], 10) : 1;
  const unit = m[3].toLowerCase();
  if (unit.startsWith('m')) return n;
  if (unit.startsWith('h')) return n * 60;
  return n * 1440;
}

// Pulls a repeat word and a reminder phrase out of the line
function extractExtras(text) {
  let t = text;
  let repeat = '';
  let remind;

  const rm = REMIND_RE.exec(t);
  if (rm) {
    const minutes = reminderMinutes(rm);
    if (ALLOWED_REMIND.includes(minutes)) {
      remind = minutes;
      t = `${t.slice(0, rm.index)} ${t.slice(rm.index + rm[0].length)}`;
    }
  }

  const wd = new RegExp(`\\bevery\\s+${WEEKDAY}\\b`, 'i').exec(t);
  if (wd) {
    repeat = 'weekly';
    t = `${t.slice(0, wd.index)} ${wd[1]} ${t.slice(wd.index + wd[0].length)}`; // chrono reads the weekday
  } else {
    const rp = /\b(?:every\s+(day|week|month|year)|(daily|weekly|monthly|yearly|annually))\b/i.exec(t);
    if (rp) {
      repeat = REPEAT_WORDS[(rp[1] || rp[2]).toLowerCase()];
      t = `${t.slice(0, rp.index)} ${t.slice(rp.index + rp[0].length)}`;
    }
  }
  return { text: t.replace(/\s+/g, ' ').trim(), repeat, remind };
}

/**
 * Returns { title, date, allDay, start, end, found, repeat, remind }.
 * date is "YYYY-MM-DD" or null when no date or time was found.
 * start and end are "HH:MM" and only meaningful when allDay is false.
 * repeat is "" or daily, weekly, monthly, yearly. remind is minutes before, or undefined.
 * A repeat word with no date means today, all day.
 */
export function parseQuickAdd(text, now = new Date()) {
  const x = extractExtras((text || '').trim());
  const p = parseDate(x.text, now);
  const out = { ...p, repeat: x.repeat, remind: x.remind };
  if (x.repeat && !p.found) {
    out.date = toDateKey(now);
    out.allDay = true;
    out.found = true;
  }
  return out;
}

const REMIND_TEXT = {
  0: 'at time of event', 5: '5 min before', 10: '10 min before', 15: '15 min before',
  30: '30 min before', 60: '1 hour before', 1440: '1 day before',
};

/** Short text shown while typing, e.g. "Fri 11 Dec, 15:00 to 16:00" */
export function quickAddPreview(p) {
  const parts = [];
  if (p.found) {
    const [y, m, d] = p.date.split('-').map(Number);
    const day = new Date(y, m - 1, d).toLocaleDateString('en-GB', {
      weekday: 'short', day: 'numeric', month: 'short',
    });
    parts.push(p.allDay ? `${day}, all day` : `${day}, ${p.start} to ${p.end}`);
  }
  if (p.repeat) parts.push(`repeats ${p.repeat}`);
  if (p.remind !== undefined) parts.push(`reminder ${REMIND_TEXT[p.remind]}`);
  return parts.join(' · ');
}
