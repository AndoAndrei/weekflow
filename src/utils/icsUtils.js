// Reads the council calendar. Only all-day entries are collections; the timed
// "Bin reminder" entries are skipped. Moved dates replace the usual ones.
const DAY = 86400000;
const toMs = (v) => Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8));
const toKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const clean = (v = '') => v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function parseCollections(text, from, to) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const items = [];
  let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') cur = { EXDATE: [] };
    else if (line === 'END:VEVENT') { items.push(cur); cur = null; }
    else if (cur) {
      const i = line.indexOf(':');
      const name = line.slice(0, i).split(';')[0];
      const value = line.slice(i + 1);
      if (name === 'EXDATE') cur.EXDATE.push(...value.split(','));
      else if (!(name in cur)) cur[name] = value; // first one wins (skips alarm text)
    }
  }

  const moved = new Set(items.filter((e) => e['RECURRENCE-ID'])
    .map((e) => `${e.UID}|${e['RECURRENCE-ID'].slice(0, 8)}`));
  const found = new Map();
  const add = (e, ms) => {
    const date = toKey(ms);
    const title = clean(e.SUMMARY);
    if (date >= from && date <= to) found.set(`${date}|${title}`, { date, title, notes: clean(e.DESCRIPTION) });
  };
  const end = toMs(to.replace(/-/g, ''));

  for (const e of items) {
    if (e.STATUS === 'CANCELLED' || !/^\d{8}$/.test(e.DTSTART || '')) continue;
    const start = toMs(e.DTSTART);
    if (!e.RRULE) { add(e, start); continue; }
    const rule = Object.fromEntries(e.RRULE.split(';').map((p) => p.split('=')));
    if (rule.FREQ !== 'WEEKLY') { add(e, start); continue; }
    const step = 7 * DAY * Number(rule.INTERVAL || 1);
    const last = rule.UNTIL ? Math.min(toMs(rule.UNTIL), end) : end;
    const count = Number(rule.COUNT || Infinity);
    const skip = new Set(e.EXDATE.map((d) => d.slice(0, 8)));
    for (let n = 0, ms = start; ms <= last && n < count; n += 1, ms += step) {
      const day = toKey(ms).replace(/-/g, '');
      if (!skip.has(day) && !moved.has(`${e.UID}|${day}`)) add(e, ms);
    }
  }
  return [...found.values()].sort((a, b) => a.date.localeCompare(b.date));
}
