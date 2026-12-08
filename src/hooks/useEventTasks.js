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
    events.forEach((ev) => {
      if (!ev.alsoTask || ev.repeat || ev.taskCreated) return;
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

    if (!ev.alsoTask || ev.repeat) {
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
    deleteEvent(id);
  }, [removeTaskById, deleteEvent]);

  return { saveEventWithTask, deleteEventWithTask };
}
