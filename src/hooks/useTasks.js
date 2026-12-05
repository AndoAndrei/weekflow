// useTasks.js
// WeekFlow
// Author: Andrei Ando
//
// Tasks live in Firestore at users/{uid}/tasks/{taskId}. The screen state is
// updated first (instant), then the difference is written to Firestore.
// A live listener brings in changes made on other devices.

import { useState, useEffect, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';
import { loadTasks } from '../utils/storage';
import { toDateKey, todayKey, getWeekStart } from '../utils/weekUtils';

// Uncompleted tasks first, completed below, each group keeping manual order
function compareTasks(a, b) {
  return (
    Number(!!a.completed) - Number(!!b.completed) ||
    (a.order ?? 0) - (b.order ?? 0) ||
    new Date(a.createdAt) - new Date(b.createdAt)
  );
}

function applyRollover(tasks) {
  const today = todayKey();
  const todayWeekStart = toDateKey(getWeekStart(new Date()));
  return tasks.map((task) => {
    if (task.completed) return task;
    const taskDate = task.assignedDate;
    if (taskDate < today) {
      const taskWeekStart = toDateKey(getWeekStart(new Date(taskDate)));
      if (taskWeekStart === todayWeekStart) return { ...task, assignedDate: today };
      return { ...task, assignedDate: todayWeekStart };
    }
    return task;
  });
}

// Stable fingerprint, so key order never causes false changes
const sig = (t) => JSON.stringify(Object.keys(t).sort().map((k) => [k, t[k]]));
const clean = (t) => JSON.parse(JSON.stringify(t));

function pushChanges(uid, upserts, deletes) {
  const ops = [
    ...upserts.map((t) => ({ type: 'set', t })),
    ...deletes.map((id) => ({ type: 'del', id })),
  ];
  // Batches hold up to 500 writes; stay well under
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    ops.slice(i, i + 400).forEach((op) => {
      if (op.type === 'set') batch.set(doc(db, 'users', uid, 'tasks', op.t.id), clean(op.t));
      else batch.delete(doc(db, 'users', uid, 'tasks', op.id));
    });
    batch.commit().catch((e) => console.error('WeekFlow: sync write failed', e));
  }
}

export default function useTasks(uid) {
  const [tasks, setTasks] = useState([]);
  const [ready, setReady] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const syncedRef = useRef(new Map()); // id -> fingerprint of what the cloud has
  const readyRef = useRef(false);

  // Live listener
  useEffect(() => {
    if (!uid) return undefined;
    const unsub = onSnapshot(
      collection(db, 'users', uid, 'tasks'),
      (snap) => {
        // While our own writes are still pending, our screen state is the truth
        if (readyRef.current && snap.metadata.hasPendingWrites) return;
        const list = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
        syncedRef.current = new Map(list.map((t) => [t.id, sig(t)]));
        readyRef.current = true;
        setSyncError(false);
        setTasks(applyRollover(list));
        setReady(true);
      },
      (err) => {
        console.error('WeekFlow: sync listener failed', err);
        setSyncError(true);
      }
    );
    return unsub;
  }, [uid]);

  // Send any difference between screen state and cloud state
  useEffect(() => {
    if (!uid || !readyRef.current) return;
    const prev = syncedRef.current;
    const next = new Map();
    const upserts = [];
    const deletes = [];
    tasks.forEach((t) => {
      const s = sig(t);
      next.set(t.id, s);
      if (prev.get(t.id) !== s) upserts.push(t);
    });
    prev.forEach((_, id) => { if (!next.has(id)) deletes.push(id); });
    if (!upserts.length && !deletes.length) return;
    syncedRef.current = next;
    pushChanges(uid, upserts, deletes);
  }, [tasks, uid]);

  // Roll over when midnight passes while the app is open
  useEffect(() => {
    let day = todayKey();
    const interval = setInterval(() => {
      const today = todayKey();
      if (today !== day) {
        day = today;
        setTasks((prev) => applyRollover(prev));
      }
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const addTask = useCallback((title, assignedDate) => {
    setTasks((prev) => {
      const dayTasks = prev.filter((t) => t.assignedDate === (assignedDate || todayKey()));
      const maxOrder = dayTasks.reduce((m, t) => Math.max(m, t.order ?? 0), -1);
      const task = {
        id: uuidv4(),
        title: title.trim(),
        comment: '',
        completed: false,
        completedAt: null,
        assignedDate: assignedDate || todayKey(),
        createdAt: new Date().toISOString(),
        order: maxOrder + 1,
      };
      return [...prev, task];
    });
  }, []);

  const toggleTask = useCallback((id) => {
    setTasks((prev) => prev.map((t) => {
      if (t.id !== id) return t;
      const nowCompleted = !t.completed;
      return {
        ...t,
        completed: nowCompleted,
        completedAt: nowCompleted ? new Date().toISOString() : null,
      };
    }));
  }, []);

  const editTask = useCallback((id, newTitle) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, title: newTitle.trim() } : t)));
  }, []);

  const setComment = useCallback((id, comment) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, comment } : t)));
  }, []);

  // ---- Soft delete with undo ----
  const [pendingDeletes, setPendingDeletes] = useState([]); // [{ id, task, expiresAt }]
  const deleteTimers = useRef({});

  const deleteTask = useCallback((id) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    setTasks((prev) => prev.filter((t) => t.id !== id));
    setPendingDeletes((prev) => [...prev, { id, task, expiresAt: Date.now() + 4000 }]);

    deleteTimers.current[id] = setTimeout(() => {
      setPendingDeletes((prev) => prev.filter((p) => p.id !== id));
      delete deleteTimers.current[id];
    }, 4000);
  }, [tasks]);

  const undoDelete = useCallback((id) => {
    clearTimeout(deleteTimers.current[id]);
    delete deleteTimers.current[id];

    setPendingDeletes((prev) => {
      const entry = prev.find((p) => p.id === id);
      if (entry) {
        setTasks((prevTasks) => [...prevTasks, entry.task]);
      }
      return prev.filter((p) => p.id !== id);
    });
  }, []);

  const moveTask = useCallback((taskId, targetDateKey, targetIndex) => {
    setTasks((prev) => {
      const task = prev.find((t) => t.id === taskId);
      if (!task) return prev;
      const without = prev.filter((t) => t.id !== taskId);
      const dayTasks = without
        .filter((t) => t.assignedDate === targetDateKey)
        .sort(compareTasks);
      dayTasks.splice(targetIndex, 0, { ...task, assignedDate: targetDateKey });
      const reordered = dayTasks.map((t, i) => ({ ...t, order: i }));
      const otherTasks = without.filter((t) => t.assignedDate !== targetDateKey);
      return [...otherTasks, ...reordered];
    });
  }, []);

  // Replace all tasks (used after import restore)
  const restoreTasks = useCallback((imported) => {
    setTasks(imported);
  }, []);

  // One-time import of the tasks saved in this browser before sync existed.
  // Adds only tasks the account does not have yet. Local copy is left untouched.
  const importLocalTasks = useCallback(() => {
    const local = loadTasks();
    setTasks((prev) => {
      const have = new Set(prev.map((t) => t.id));
      const extra = local.filter((t) => t && t.id && !have.has(t.id));
      return [...prev, ...extra];
    });
    return local.length;
  }, []);

  // Task made from a calendar event. Creates it, or updates it until it is ticked off.
  const upsertEventTask = useCallback((task) => {
    setTasks((prev) => {
      const existing = prev.find((t) => t.id === task.id);
      if (!existing) {
        const maxOrder = prev
          .filter((t) => t.assignedDate === task.assignedDate)
          .reduce((m, t) => Math.max(m, t.order ?? 0), -1);
        return [...prev, { ...task, order: maxOrder + 1 }];
      }
      if (existing.completed) return prev;
      return prev.map((t) =>
        t.id === task.id
          ? { ...t, title: task.title, comment: task.comment, assignedDate: task.assignedDate }
          : t
      );
    });
  }, []);

  // Removes a task unless it is ticked off (used when its event is deleted)
  const removeTaskById = useCallback((id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id || t.completed));
  }, []);

  const tasksForDay = useCallback(
    (dateKey) =>
      tasks
        .filter((t) => t.assignedDate === dateKey)
        .sort(compareTasks),
    [tasks]
  );

  const forceRollover = useCallback(() => {
    setTasks((prev) => applyRollover(prev));
  }, []);

  return {
    tasks, ready, syncError,
    addTask, toggleTask, editTask, setComment,
    deleteTask, undoDelete, pendingDeletes,
    moveTask, restoreTasks, importLocalTasks, tasksForDay, forceRollover,
    upsertEventTask, removeTaskById,
  };
}
