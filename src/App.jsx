// App.jsx
// WeekFlow
// Author: Andrei Ando

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import DayCard from './components/DayCard';
import AddTaskSheet from './components/AddTaskSheet';
import FAB from './components/FAB';
import DragContext from './components/DragContext';
import BackupSheet from './components/BackupSheet';
import UndoToast from './components/UndoToast';
import AuthScreen from './components/AuthScreen';
import NotificationSetting from './components/NotificationSetting';
import CalendarView from './components/CalendarView';
import EventSheet from './components/EventSheet';
import FeedSetting from './components/FeedSetting';
import SettingsSheet from './components/SettingsSheet';
import { useFeeds } from './hooks/useFeeds';
import { ConfirmProvider } from './components/ConfirmDialog';
import useEvents from './hooks/useEvents';
import useEventTasks from './hooks/useEventTasks';
import useReminders from './hooks/useReminders';
import { eventTaskId, eventIdOfTask, isEventTask, expandEvents } from './utils/calendarUtils';
import useTasks from './hooks/useTasks';
import useDarkMode from './hooks/useDarkMode';
import { ThemeContext, light, dark } from './theme';
import useAuth from './firebase/useAuth';
import { getLastBackupMeta, loadTasks } from './utils/storage';
import { getWeekDays, toDateKey, todayKey, weekRangeLabel } from './utils/weekUtils';

const weekDays = getWeekDays();
const BACKUP_NUDGE_KEY = 'weekflow_backup_nudge';

function Planner({ user, onSignOut }) {
  const isDark = useDarkMode();
  const theme = isDark ? dark : light;

  const {
    tasks, ready, syncError,
    addTask, toggleTask, editTask, setComment,
    deleteTask, undoDelete, pendingDeletes,
    moveTask, restoreTasks, importLocalTasks, tasksForDay,
    upsertEventTask, removeTaskById,
  } = useTasks(user.uid);

  const {
    events, ready: eventsReady, error: eventsError,
    saveEvent, patchEvent, deleteEvent, restoreEvents,
  } = useEvents(user.uid);

  const { saveEventWithTask, deleteEventWithTask } = useEventTasks({
    events, eventsReady, tasks, tasksReady: ready, weekDays,
    upsertEventTask, removeTaskById, saveEvent, patchEvent, deleteEvent,
  });

  const { syncReminder, removeReminder, topUpReminders, sendTest } = useReminders(user.uid);
  const handleSaveEvent = useCallback((ev) => {
    const previous = events.find((e) => e.id === ev.id);
    saveEventWithTask(ev);
    syncReminder(ev, previous);
  }, [events, saveEventWithTask, syncReminder]);
  const handleDeleteEvent = useCallback((id) => {
    const previous = events.find((e) => e.id === id);
    deleteEventWithTask(id);
    removeReminder(id, previous);
  }, [events, deleteEventWithTask, removeReminder]);

  // Keep repeating events topped up with their next reminders (on open, on change, on return to the app)
  const eventsRef = useRef(events);
  eventsRef.current = events;
  useEffect(() => {
    if (eventsReady) topUpReminders(events);
  }, [events, eventsReady, topUpReminders]);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && eventsReady) topUpReminders(eventsRef.current);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [eventsReady, topUpReminders]);

  // Restore from a backup file. Events are replaced only when the backup has them.
  const handleRestore = useCallback((importedTasks, importedEvents) => {
    let finalEvents = events;
    if (importedEvents) {
      const removedIds = restoreEvents(importedEvents);
      removedIds.forEach((id) => removeReminder(id, events.find((e) => e.id === id)));
      const before = new Map(events.map((e) => [e.id, e]));
      importedEvents.forEach((ev) => {
        // Rebuild the reminder doc; skip events that never had one
        if (ev.remind != null || before.get(ev.id)?.remind != null || ev.repeat || before.get(ev.id)?.repeat) {
          syncReminder(ev, before.get(ev.id));
        }
      });
      finalEvents = importedEvents;
    }
    // Drop untouched event tasks whose event no longer exists, so none are left over
    const ids = new Set(finalEvents.map((e) => e.id));
    const tasksOut = importedTasks.filter(
      (t) => !(isEventTask(t) && !t.completed && !ids.has(eventIdOfTask(t.id)))
    );
    restoreTasks(tasksOut);
    setBackupOpen(false);
  }, [events, restoreEvents, removeReminder, syncReminder, restoreTasks]);

  // Calendar and event form
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [eventSheet, setEventSheet] = useState(null); // { event, date } or null
  const openNewEvent = useCallback((date) => setEventSheet({ event: null, date }), []);
  const openEditEvent = useCallback((event) => {
    if (!event.feed) setEventSheet({ event, date: event.date }); // feed items are read only
  }, []);
  const feeds = useFeeds(user.uid);
  const shownEvents = [...events, ...feeds.feedEvents]; // display and search only

  // Events shown on a day card. One that already became a task is shown as the task.
  const eventsForDay = (key) =>
    expandEvents(shownEvents, key, key)
      .filter((e) => !(e.alsoTask && tasks.some((t) => t.id === eventTaskId(e.id, e.occDate))))
      .sort((a, b) => Number(!!b.allDay) - Number(!!a.allDay) || (a.start || '').localeCompare(b.start || ''));

  // Offer to import tasks saved on this device before sync existed
  const importKey = `weekflow_import_${user.uid}`;
  const localCount = useMemo(() => loadTasks().length, []);
  const [showImport, setShowImport] = useState(false);
  useEffect(() => {
    if (!ready) return;
    if (localCount > 0 && !localStorage.getItem(importKey)) setShowImport(true);
  }, [ready]);
  const finishImport = (doImport) => {
    if (doImport) importLocalTasks();
    localStorage.setItem(importKey, '1');
    setShowImport(false);
  };

  // Scroll to today once the tasks have loaded, leaving room for the sticky header
  // (the header and any banners are measured, so today's card is not tucked under it)
  const headerRef = useRef(null);
  const scrolledToToday = useRef(false);
  useEffect(() => {
    if (!ready || scrolledToToday.current) return undefined;
    const t = setTimeout(() => {
      scrolledToToday.current = true;
      const el = document.querySelector(`[data-day-key="${todayKey()}"]`);
      if (!el) return;
      const headerH = headerRef.current ? headerRef.current.offsetHeight : 0;
      const top = el.getBoundingClientRect().top + window.scrollY - headerH - 12;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 150);
    return () => clearTimeout(t);
  }, [ready]);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetDate, setSheetDate] = useState(todayKey());
  const [backupOpen, setBackupOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showNudge, setShowNudge] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const lastNudge = localStorage.getItem(BACKUP_NUDGE_KEY);
    const today = todayKey();
    if (lastNudge === today) return;
    const meta = getLastBackupMeta();
    if (!meta) {
      if (tasks.length > 0) setShowNudge(true);
      return;
    }
    const hoursSince = (Date.now() - new Date(meta.timestamp)) / 36e5;
    if (hoursSince > 24) setShowNudge(true);
  }, [ready]);

  const dismissNudge = () => {
    localStorage.setItem(BACKUP_NUDGE_KEY, todayKey());
    setShowNudge(false);
  };

  const handleNudgeBackup = () => {
    dismissNudge();
    setBackupOpen(true);
  };

  const openAddSheet = useCallback((date) => {
    setSheetDate(date ? toDateKey(date) : todayKey());
    setSheetOpen(true);
  }, []);

  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const handleAdd = useCallback((title, dateKey) => { addTask(title, dateKey); }, [addTask]);

  return (
    <ThemeContext.Provider value={theme}>
      <ConfirmProvider>
      <DragContext onMoveTask={moveTask} weekDays={weekDays}>
        <div
          className="min-h-screen"
          style={{
            backgroundColor: theme.bg,
            fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
            color: theme.textPrimary,
            transition: 'background-color 300ms ease, color 300ms ease',
          }}
        >
          {/* Sticky header */}
          <header
            ref={headerRef}
            className="sticky top-0 z-30 px-5"
            style={{
              backgroundColor: theme.bgHeader,
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              paddingTop: 'max(env(safe-area-inset-top), 12px)',
              borderBottom: `0.5px solid ${theme.borderStrong}`,
              transition: 'background-color 300ms ease, border-color 300ms ease',
            }}
          >
            <div className="max-w-2xl mx-auto pb-3 flex items-end justify-between">
              <div>
                <h1 className="text-3xl font-bold leading-tight" style={{ letterSpacing: '-0.5px', color: theme.textPrimary }}>
                  This Week
                </h1>
                <p className="text-sm mt-0.5" style={{ color: theme.textSecondary }}>
                  {weekRangeLabel()}
                </p>
              </div>

              <div className="flex items-center gap-2 mb-0.5">
                <button
                  onClick={() => setCalendarOpen(true)}
                  className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: theme.surfaceAlt }}
                  aria-label="Calendar"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <rect x="2" y="3" width="12" height="11" rx="2" stroke={theme.textSecondary} strokeWidth="1.5" />
                    <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" stroke={theme.textSecondary} strokeWidth="1.5" strokeLinecap="round" />
                  </svg>
                </button>
                <button
                  onClick={() => setBackupOpen(true)}
                  className="w-9 h-9 rounded-full flex items-center justify-center relative"
                  style={{ backgroundColor: theme.surfaceAlt }}
                  aria-label="Backup"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path d="M2.5 10v2.5a1 1 0 001 1h9a1 1 0 001-1V10" stroke={theme.textSecondary} strokeWidth="1.5" strokeLinecap="round" />
                    <path d="M8 2.5v7M5.5 7L8 9.5 10.5 7" stroke={theme.textSecondary} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {!getLastBackupMeta() && tasks.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full" style={{ backgroundColor: theme.delete }} />
                  )}
                </button>
                <button
                  onClick={() => setSettingsOpen(true)}
                  className="w-9 h-9 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: theme.surfaceAlt }}
                  aria-label="Settings"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke={theme.textSecondary} strokeWidth="1.5" strokeLinecap="round">
                    <path d="M2 4.5h5M11 4.5h3M2 11.5h3M9 11.5h5" />
                    <circle cx="9" cy="4.5" r="2" />
                    <circle cx="7" cy="11.5" r="2" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Backup nudge banner */}
            {showNudge && (
              <div
                className="max-w-2xl mx-auto mb-3 px-4 py-2.5 rounded-2xl flex items-center justify-between gap-3"
                style={{ backgroundColor: theme.nudgeBg, border: `1px solid ${theme.nudgeBorder}` }}
              >
                <p className="text-sm font-medium" style={{ color: theme.nudgeText }}>
                  Back up your tasks and events to avoid data loss
                </p>
                <div className="flex gap-2 flex-shrink-0">
                  <button onClick={dismissNudge} className="text-xs px-2 py-1 rounded-lg" style={{ color: theme.textSecondary, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }}>
                    Later
                  </button>
                  <button onClick={handleNudgeBackup} className="text-xs px-2 py-1 rounded-lg font-semibold" style={{ backgroundColor: theme.accent, color: '#000' }}>
                    Back up
                  </button>
                </div>
              </div>
            )}
          </header>

          {/* Day cards */}
          <main className="max-w-2xl mx-auto px-4 py-4 pb-28 flex flex-col gap-3">
            {syncError && (
              <div className="px-4 py-2.5 rounded-2xl text-sm font-medium" style={{ backgroundColor: theme.nudgeBg, border: `1px solid ${theme.nudgeBorder}`, color: theme.nudgeText }}>
                Cannot sync right now. Your changes are kept on screen only.
              </div>
            )}
            {showImport && (
              <div className="px-4 py-3 rounded-2xl flex items-center justify-between gap-3" style={{ backgroundColor: theme.nudgeBg, border: `1px solid ${theme.nudgeBorder}` }}>
                <p className="text-sm font-medium" style={{ color: theme.nudgeText }}>
                  Found {localCount} task{localCount !== 1 ? 's' : ''} on this device. Add to your account?
                </p>
                <div className="flex gap-2 flex-shrink-0">
                  <button onClick={() => finishImport(false)} className="text-xs px-2 py-1 rounded-lg" style={{ color: theme.textSecondary, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)' }}>
                    Skip
                  </button>
                  <button onClick={() => finishImport(true)} className="text-xs px-2 py-1 rounded-lg font-semibold" style={{ backgroundColor: theme.accent, color: '#000' }}>
                    Import
                  </button>
                </div>
              </div>
            )}
            {weekDays.map((date) => {
              const key = toDateKey(date);
              return (
                <DayCard
                  key={key}
                  date={date}
                  tasks={tasksForDay(key)}
                  events={eventsForDay(key)}
                  onEventClick={openEditEvent}
                  onToggle={toggleTask}
                  onDelete={deleteTask}
                  onEdit={editTask}
                  onComment={setComment}
                  onAddForDay={openAddSheet}
                />
              );
            })}
            <p className="text-center text-xs pt-2" style={{ color: theme.textTertiary }}>
              WeekFlow · Synced · {user.email}
            </p>
            <button onClick={onSignOut} className="text-center text-xs pb-4" style={{ color: theme.textSecondary }}>
              Sign out
            </button>
          </main>

          <FAB onClick={() => openAddSheet(null)} />

          {sheetOpen && (
            <AddTaskSheet defaultDate={sheetDate} onAdd={handleAdd} onClose={closeSheet} />
          )}

          <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)}>
            <NotificationSetting uid={user.uid} onSendTest={sendTest} />
            <FeedSetting {...feeds} />
          </SettingsSheet>

          {backupOpen && (
            <BackupSheet
              tasks={tasks}
              events={events}
              eventsReady={eventsReady}
              onRestore={handleRestore}
              onClose={() => setBackupOpen(false)}
            />
          )}

          {calendarOpen && (
            <CalendarView
              events={shownEvents}
              tasks={tasks}
              eventsError={eventsError}
              onClose={() => setCalendarOpen(false)}
              onAddEvent={openNewEvent}
              onEditEvent={openEditEvent}
              onToggleTask={toggleTask}
            />
          )}

          {eventSheet && (
            <EventSheet
              event={eventSheet.event}
              defaultDate={eventSheet.date}
              onSave={handleSaveEvent}
              onDelete={handleDeleteEvent}
              onClose={() => setEventSheet(null)}
            />
          )}

          <UndoToast pendingDeletes={pendingDeletes} onUndo={undoDelete} />
        </div>
      </DragContext>
      </ConfirmProvider>
    </ThemeContext.Provider>
  );
}

export default function App() {
  const isDark = useDarkMode();
  const theme = isDark ? dark : light;
  const { user, loading, busy, error, setError, signIn, signUp, logOut } = useAuth();

  if (loading) {
    return <div className="min-h-screen" style={{ backgroundColor: theme.bg }} />;
  }

  // Stay on the sign-in screen while an account is being checked or created
  if (!user || busy) {
    return (
      <ThemeContext.Provider value={theme}>
        <AuthScreen
          busy={busy}
          error={error}
          setError={setError}
          onSignIn={signIn}
          onSignUp={signUp}
        />
      </ThemeContext.Provider>
    );
  }

  return <Planner key={user.uid} user={user} onSignOut={logOut} />;
}
