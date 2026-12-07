// storage.js
// WeekFlow
// Author: Andrei Ando

const TASKS_KEY = 'weekflow_tasks';
const LAST_OPEN_KEY = 'weekflow_last_open';
const BACKUP_META_KEY = 'weekflow_last_backup';

export function loadTasks() {
  try {
    const raw = localStorage.getItem(TASKS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveTasks(tasks) {
  try {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  } catch (e) {
    console.error('WeekFlow: failed to save tasks', e);
  }
}

export function loadLastOpen() {
  return localStorage.getItem(LAST_OPEN_KEY) || null;
}

export function saveLastOpen(dateKey) {
  localStorage.setItem(LAST_OPEN_KEY, dateKey);
}

// --- Backup ---

export function getLastBackupMeta() {
  try {
    const raw = localStorage.getItem(BACKUP_META_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setLastBackupMeta(meta) {
  localStorage.setItem(BACKUP_META_KEY, JSON.stringify(meta));
}

/**
 * Triggers a JSON file download the user can save to iCloud / Files.
 * Pass events to include them (backup version 3). Without events the file
 * is the old version 2 format.
 * Returns the backup meta.
 */
export function exportBackup(tasks, events) {
  const now = new Date();
  const timestamp = now.toISOString();
  const withEvents = Array.isArray(events);
  const payload = {
    exportedAt: timestamp,
    version: withEvents ? 3 : 2,
    tasks,
    ...(withEvents ? { events } : {}),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = now.toLocaleDateString('en-GB').replace(/\//g, '-'); // DD-MM-YYYY
  a.href = url;
  a.download = `weekflow-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  const meta = { timestamp, taskCount: tasks.length };
  if (withEvents) meta.eventCount = events.length;
  setLastBackupMeta(meta);
  return meta;
}

// Keeps only usable events from a backup file
function cleanBackupEvents(list) {
  return list
    .filter(
      (ev) =>
        ev &&
        typeof ev.id === 'string' &&
        ev.id.length > 0 &&
        !ev.id.includes('/') &&
        typeof ev.title === 'string' &&
        typeof ev.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(ev.date)
    )
    .map((ev) => ({ ...ev, remind: typeof ev.remind === 'number' ? ev.remind : null }));
}

/**
 * Reads a JSON backup file chosen by the user.
 * Returns { tasks, events }. events is null when the file has none
 * (backup version 1 or 2), which means "leave events as they are".
 * Throws on invalid format.
 */
export async function readBackup(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target.result);
        if (!Array.isArray(data.tasks)) throw new Error('Invalid backup format');
        const events = Array.isArray(data.events) ? cleanBackupEvents(data.events) : null;
        resolve({ tasks: data.tasks, events });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

// Older callers: tasks only
export async function importBackup(file) {
  return (await readBackup(file)).tasks;
}
