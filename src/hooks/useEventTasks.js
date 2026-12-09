// useEventTasks.js
// WeekFlow
// Author: Andrei Ando
//
// The "Also make it a task" switch. An event with the switch on becomes a normal
// task (fixed id ev_<eventId>) once its day is in the current week.
// - Editing the event updates its task until the task is ticked off.
// - Deleting the event removes its task unless it is ticked off.
// - If you delete only the task, it does not come back (event.taskCreated stays true).

import { useEffect, useRef, useCallback } from 'react';
import { toDateKey, todayKey } from '../utils/weekUtils';
import { eventTaskId, eventTaskTitle } from '../utils/calendarUtils';
import {
  buildEventTask, dueSeriesTasks, planSeriesTasks, recentDates,
} from '../utils/eventTaskUtils';

function buildTask(ev) {
  return {
    id: eventTaskId(ev.id),
    title: eventTaskTitle(ev),
    comment: ev.notes || '',
    completed: false,
    completedAt: null,
    assignedDate: ev.date,
    createdAt: new Date().toISOString(),
  };
}

export default function useEventTasks({
  events, eventsReady, tasks, tasksReady, weekDays,
  upsertEventTask, removeTaskById, saveEvent, patchEvent, deleteEvent,
}) {
  const handled = useRef(new Set());
  const weekKeys = new Set(weekDays.map(toDateKey));

  // Create the task when the event's day is in the current week
  useEffect(() => {
    if (!eventsReady || !tasksReady) return;
    const today = todayKey();
    const weekFrom = toDateKey(weekDays[0]);
    const weekTo = toDateKey(weekDays[6]);
    events.forEach((ev) => {
      if (ev.repeat) {
        // A series: one task per occurrence this week that has not had one yet
        const due = dueSeriesTasks(ev, weekFrom, weekTo, today)
          .filter((o) => !handled.current.has(`${ev.id}:${o.occDate}`));
        if (!due.length) return;
        due.forEach((o) => {
          handled.current.add(`${ev.id}:${o.occDate}`);
          upsertEventTask(buildEventTask(o));
        });
        patchEvent(ev.id, {
          tasksCreated: recentDates([...(ev.tasksCreated || []), ...due.map((o) => o.occDate)], today),
        });
        return;
      }
      if (!ev.alsoTask || ev.taskCreated) return;
      if (!weekKeys.has(ev.date) || ev.date < today) return;
      const mark = `${ev.id}:${ev.date}`;
      if (handled.current.has(mark)) return;
      handled.current.add(mark);
      upsertEventTask(buildTask(ev));
      patchEvent(ev.id, { taskCreated: true });
    });
  }, [events, eventsReady, tasksReady]);

  const saveEventWithTask = useCallback((ev) => {
    const previous = events.find((e) => e.id === ev.id);
    const taskId = eventTaskId(ev.id);
    const taskExists = tasks.some((t) => t.id === taskId);
    const inWeek = weekKeys.has(ev.date);
    const next = { ...ev, taskCreated: !!previous?.taskCreated };

    if (ev.repeat) {
      // A series: plan its tasks, and clear any task it had as a one-off
      removeTaskById(taskId);
      next.taskCreated = false;
      const plan = planSeriesTasks(
        ev, previous, tasks, toDateKey(weekDays[0]), toDateKey(weekDays[6]), todayKey()
      );
      plan.upserts.forEach((t) => {
        handled.current.add(`${ev.id}:${t.id.slice(-10)}`);
        upsertEventTask(t);
      });
      plan.removes.forEach(removeTaskById);
      next.tasksCreated = plan.tasksCreated;
      saveEvent(next);
      return;
    }
    // A one-off (it may have been a series before): remove the series tasks
    tasks.filter((t) => t.id.startsWith(`ev_${ev.id}_`)).forEach((t) => removeTaskById(t.id));
    if (previous?.repeat) delete next.tasksCreated;

    if (!ev.alsoTask) {
      removeTaskById(taskId);
      next.taskCreated = false;
    } else if (taskExists) {
      if (inWeek) {
        upsertEventTask(buildTask(ev));
        next.taskCreated = true;
      } else {
        removeTaskById(taskId);
        next.taskCreated = false;
      }
    } else if (!previous?.taskCreated) {
      if (inWeek && ev.date >= todayKey()) {
        upsertEventTask(buildTask(ev));
        handled.current.add(`${ev.id}:${ev.date}`);
        next.taskCreated = true;
      }
    }
    // else: the task was deleted by hand, so it stays gone

    saveEvent(next);
  }, [events, tasks, upsertEventTask, removeTaskById, saveEvent]);

  const deleteEventWithTask = useCallback((id) => {
    removeTaskById(eventTaskId(id));
    tasks.filter((t) => t.id.startsWith(`ev_${id}_`)).forEach((t) => removeTaskById(t.id));
    deleteEvent(id);
  }, [tasks, removeTaskById, deleteEvent]);

  return { saveEventWithTask, deleteEventWithTask };
}
