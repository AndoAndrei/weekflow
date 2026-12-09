// eventTaskUtils.js
// WeekFlow
// Author: Andrei Ando
//
// "Also make it a task" for repeating events. Each occurrence becomes its own task
// (id ev_<eventId>_<occurrence date>) once its day is in the current week and not past.
// series.tasksCreated lists the occurrence dates that already had their task, so a task
// deleted by hand does not come back.

import { expandEvents, eventTaskId, eventTaskTitle, addDays, parseKey } from './calendarUtils';
import { toDateKey } from './weekUtils';

export function buildEventTask(occ, now = new Date()) {
  return {
    id: eventTaskId(occ.id, occ.occDate),
    title: eventTaskTitle(occ),
    comment: occ.notes || '',
    completed: false,
    completedAt: null,
    assignedDate: occ.date,
    createdAt: now.toISOString(),
  };
}

// Keeps the list short: dates older than 60 days are never needed again
export function recentDates(dates, today) {
  const cut = toDateKey(addDays(parseKey(today), -60));
  return dates.filter((d) => d >= cut);
}

/** Occurrences this week that are due a task now and have not had one yet */
export function dueSeriesTasks(ev, weekFrom, weekTo, today) {
  const done = new Set(ev.tasksCreated || []);
  return expandEvents([ev], weekFrom, weekTo).filter(
    (o) => o.alsoTask && o.date >= today && !done.has(o.occDate)
  );
}

/**
 * After a series is saved: which tasks to create or update, which to remove,
 * and the new tasksCreated list. Tasks from earlier weeks are left alone.
 */
export function planSeriesTasks(ev, previous, tasks, weekFrom, weekTo, today) {
  const ruleChanged = !previous
    || previous.date !== ev.date
    || previous.repeat !== ev.repeat
    || (previous.repeatUntil || null) !== (ev.repeatUntil || null);
  const created = ruleChanged ? [] : [...(ev.tasksCreated || [])];
  const upserts = [];
  const keep = new Set();
  expandEvents([ev], weekFrom, weekTo).forEach((occ) => {
    if (!occ.alsoTask) return;
    const id = eventTaskId(ev.id, occ.occDate);
    const exists = tasks.some((t) => t.id === id);
    const isDue = !created.includes(occ.occDate) && occ.date >= today;
    if (exists || isDue) {
      keep.add(id);
      upserts.push(buildEventTask(occ));
      if (!created.includes(occ.occDate)) created.push(occ.occDate);
    }
  });
  const prefix = `ev_${ev.id}_`;
  const removes = tasks
    .filter((t) => t.id.startsWith(prefix) && t.id.slice(-10) >= weekFrom && !keep.has(t.id))
    .map((t) => t.id);
  return { upserts, removes, tasksCreated: recentDates(created, today) };
}
