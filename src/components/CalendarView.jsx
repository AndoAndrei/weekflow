// CalendarView.jsx
// WeekFlow
// Author: Andrei Ando
//
// Full screen calendar: Month, Week, Day and Upcoming list.
// Events and tasks show side by side. Tasks made from events are hidden here
// because the event itself is already shown.

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useTheme } from '../theme';
import { toDateKey, todayKey, getWeekDays } from '../utils/weekUtils';
import {
  addDays, addMonths, monthGrid, parseKey, eventsOn, timeLabel, compareEvents, isEventTask,
  eventColor, eventTint, searchEvents, expandEvents, seriesRepresentative, repeatLabel,
} from '../utils/calendarUtils';

const MODES = [['month', 'Month'], ['week', 'Week'], ['day', 'Day'], ['upcoming', 'List']];
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const fmtShort = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const fmtLong = (d) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

export default function CalendarView({
  events, tasks, eventsError, onClose, onAddEvent, onEditEvent, onToggleTask,
}) {
  const theme = useTheme();
  const [mode, setMode] = useState('month');
  const [cursor, setCursor] = useState(() => new Date());
  const cursorKey = toDateKey(cursor);
  const today = todayKey();

  // Search: matches title and notes of events (not tasks)
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef(null);
  useEffect(() => {
    if (searching) searchRef.current?.focus();
  }, [searching]);
  const [closing, setClosing] = useState(false);
  const closeCalendar = () => {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 180);
  };
  const closeSearch = () => { setSearching(false); setQuery(''); };

  const calTasks = useMemo(() => tasks.filter((t) => !isEventTask(t)), [tasks]);
  const tasksOn = (key) =>
    calTasks
      .filter((t) => t.assignedDate === key)
      .sort((a, b) => Number(!!a.completed) - Number(!!b.completed) || (a.order ?? 0) - (b.order ?? 0));

  const step = (dir) => {
    if (mode === 'month') setCursor((c) => addMonths(c, dir));
    else if (mode === 'week') setCursor((c) => addDays(c, 7 * dir));
    else setCursor((c) => addDays(c, dir));
  };

  const title = (() => {
    if (searching) return 'Search';
    if (mode === 'month') return cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    if (mode === 'week') {
      const days = getWeekDays(cursor);
      return `${fmtShort(days[0])} - ${fmtShort(days[6])}`;
    }
    if (mode === 'day') return fmtLong(cursor);
    return 'Upcoming';
  })();

  // ---- small pieces ----
  const EventRow = ({ ev }) => (
    <button
      onClick={() => onEditEvent(ev)}
      className="text-left flex items-stretch gap-3 px-3 py-2 active:opacity-60 rounded-xl"
      style={{ width: 'calc(100% - 16px)', margin: '4px 8px', backgroundColor: eventTint(ev.color, theme.isDark) }}
    >
      <span className="rounded-full flex-shrink-0" style={{ width: 4, minHeight: 36, backgroundColor: eventColor(ev.color, theme.isDark) }} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold" style={{ color: theme.textSecondary }}>
          {timeLabel(ev)}{ev.repeat ? ` · ${repeatLabel(ev)}` : ''}
        </span>
        <span className="block text-base font-medium truncate" style={{ color: theme.textPrimary }}>{ev.title}</span>
        {ev.notes && (
          <span className="block text-xs truncate" style={{ color: theme.textSecondary }}>{ev.notes}</span>
        )}
      </span>
    </button>
  );

  const TaskLine = ({ task }) => (
    <button
      onClick={() => onToggleTask(task.id)}
      className="w-full text-left flex items-center gap-3 px-4 py-2.5 active:opacity-60"
    >
      <span
        className="rounded-full flex-shrink-0 flex items-center justify-center"
        style={{
          width: 20, height: 20,
          border: `1.5px solid ${task.completed ? theme.success : theme.checkboxBorder}`,
          backgroundColor: task.completed ? theme.success : 'transparent',
        }}
      >
        {task.completed && (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M2 5.2l2 2 4-4.4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span className={`text-base truncate ${task.completed ? 'strike' : ''}`} style={{ color: theme.textPrimary }}>
        {task.title}
      </span>
    </button>
  );

  const DayList = ({ dateKey, showEmpty = true }) => {
    const evs = eventsOn(events, dateKey);
    const tks = tasksOn(dateKey);
    if (!evs.length && !tks.length) {
      return showEmpty ? (
        <p className="px-4 py-2.5 text-sm" style={{ color: theme.textTertiary }}>Nothing planned</p>
      ) : null;
    }
    return (
      <>
        {evs.map((ev) => <EventRow key={ev.id + ev.date} ev={ev} />)}
        {tks.map((t) => <TaskLine key={t.id} task={t} />)}
      </>
    );
  };

  const Card = ({ children }) => (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ backgroundColor: theme.surface, border: `1px solid ${theme.border}`, boxShadow: theme.cardShadow }}
    >
      {children}
    </div>
  );

  // ---- views ----
  const renderMonth = () => {
    const cells = monthGrid(cursor);
    return (
      <>
        <Card>
          <div className="grid grid-cols-7 px-1 pt-2">
            {WEEKDAYS.map((w, i) => (
              <div key={i} className="text-center text-xs font-semibold py-1" style={{ color: theme.textSecondary }}>
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 px-1 pb-2">
            {cells.map((d) => {
              const key = toDateKey(d);
              const inMonth = d.getMonth() === cursor.getMonth();
              const selected = key === cursorKey;
              const isToday = key === today;
              const evs = eventsOn(events, key);
              const hasTasks = tasksOn(key).length > 0;
              return (
                <button
                  key={key}
                  onClick={() => setCursor(d)}
                  className="flex flex-col items-center py-1"
                  style={{ opacity: inMonth ? 1 : 0.35 }}
                >
                  <span
                    className="flex items-center justify-center text-sm font-semibold rounded-full"
                    style={{
                      width: 32, height: 32,
                      backgroundColor: isToday ? theme.check : 'transparent',
                      color: isToday ? '#000' : theme.textPrimary,
                      boxShadow: selected && !isToday ? `inset 0 0 0 1.5px ${theme.textSecondary}` : 'none',
                    }}
                  >
                    {d.getDate()}
                  </span>
                  <span className="flex gap-0.5 mt-1" style={{ height: 6 }}>
                    {evs.slice(0, 3).map((ev) => (
                      <span key={ev.id} className="rounded-full" style={{ width: 5, height: 5, backgroundColor: eventColor(ev.color, theme.isDark) }} />
                    ))}
                    {hasTasks && evs.length < 3 && (
                      <span className="rounded-full" style={{ width: 5, height: 5, backgroundColor: theme.textTertiary }} />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
        <p className="text-xs font-bold uppercase tracking-wide mt-4 mb-2 px-1" style={{ color: theme.textSecondary }}>
          {cursorKey === today ? 'Today' : fmtLong(cursor)}
        </p>
        <Card><DayList dateKey={cursorKey} /></Card>
      </>
    );
  };

  const renderWeek = () => (
    <div className="flex flex-col gap-3">
      {getWeekDays(cursor).map((d) => {
        const key = toDateKey(d);
        return (
          <Card key={key}>
            <button
              onClick={() => { setCursor(d); setMode('day'); }}
              className="w-full flex items-center gap-2 px-4 pt-3 pb-1 text-left"
            >
              <span
                className="flex items-center justify-center text-sm font-bold rounded-full"
                style={{
                  width: 28, height: 28,
                  backgroundColor: key === today ? theme.check : 'transparent',
                  color: key === today ? '#000' : theme.textPrimary,
                }}
              >
                {d.getDate()}
              </span>
              <span className="text-xs font-bold uppercase" style={{ color: theme.textSecondary, letterSpacing: '0.06em' }}>
                {d.toLocaleDateString('en-GB', { weekday: 'long' })}
              </span>
            </button>
            <DayList dateKey={key} />
          </Card>
        );
      })}
    </div>
  );

  const renderDay = () => <Card><DayList dateKey={cursorKey} /></Card>;

  const renderUpcoming = () => {
    const list = expandEvents(events, today, toDateKey(addDays(new Date(), 90)))
      .sort((a, b) => a.date.localeCompare(b.date) || compareEvents(a, b));
    if (!list.length) {
      return <p className="text-center text-sm pt-10" style={{ color: theme.textTertiary }}>Nothing coming up</p>;
    }
    const groups = [];
    list.forEach((ev) => {
      const last = groups[groups.length - 1];
      if (last && last.date === ev.date) last.items.push(ev);
      else groups.push({ date: ev.date, items: [ev] });
    });
    const tomorrow = toDateKey(addDays(new Date(), 1));
    return (
      <div className="flex flex-col gap-4">
        {groups.map((g) => (
          <div key={g.date}>
            <p className="text-xs font-bold uppercase tracking-wide mb-2 px-1" style={{ color: theme.textSecondary }}>
              {g.date === today ? 'Today' : g.date === tomorrow ? 'Tomorrow' : fmtLong(parseKey(g.date))}
            </p>
            <Card>{g.items.map((ev) => <EventRow key={ev.id + ev.date} ev={ev} />)}</Card>
          </div>
        ))}
      </div>
    );
  };

  const renderSearch = () => {
    if (!query.trim()) {
      return <p className="text-center text-sm pt-10" style={{ color: theme.textTertiary }}>Search event titles and notes</p>;
    }
    const found = searchEvents(events, query).map((e) => seriesRepresentative(e, today));
    if (!found.length) {
      return <p className="text-center text-sm pt-10" style={{ color: theme.textTertiary }}>No events found</p>;
    }
    const byDate = (a, b) => a.date.localeCompare(b.date) || compareEvents(a, b);
    const coming = found.filter((e) => e.date >= today).sort(byDate);
    const past = found.filter((e) => e.date < today).sort((a, b) => byDate(b, a));
    const group = (list) => {
      const groups = [];
      list.forEach((ev) => {
        const last = groups[groups.length - 1];
        if (last && last.date === ev.date) last.items.push(ev);
        else groups.push({ date: ev.date, items: [ev] });
      });
      return groups;
    };
    const section = (label, list) => list.length > 0 && (
      <div className="flex flex-col gap-4">
        <p className="text-sm font-bold px-1" style={{ color: theme.textPrimary }}>{label}</p>
        {group(list).map((g) => (
          <div key={g.date}>
            <p className="text-xs font-bold uppercase tracking-wide mb-2 px-1" style={{ color: theme.textSecondary }}>
              {g.date === today ? 'Today' : fmtLong(parseKey(g.date)) + ' ' + parseKey(g.date).getFullYear()}
            </p>
            <Card>{g.items.map((ev) => <EventRow key={ev.id + ev.date} ev={ev} />)}</Card>
          </div>
        ))}
      </div>
    );
    return (
      <div className="flex flex-col gap-6">
        <p className="text-xs px-1" style={{ color: theme.textSecondary }}>
          {found.length} {found.length === 1 ? 'event' : 'events'}
        </p>
        {section('Upcoming', coming)}
        {section('Past', past)}
      </div>
    );
  };

  const navBtn = {
    width: 36, height: 36, backgroundColor: theme.surfaceAlt, color: theme.textSecondary,
  };

  return (
    <div
      className={`fixed inset-0 overflow-y-auto ${closing ? 'calendar-exit' : 'calendar-enter'}`}
      style={{ zIndex: 45, backgroundColor: theme.bg, color: theme.textPrimary }}
    >
      <header
        className="sticky top-0 px-5"
        style={{
          backgroundColor: theme.bgHeader,
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          paddingTop: 'max(env(safe-area-inset-top), 12px)',
          borderBottom: `0.5px solid ${theme.borderStrong}`,
          zIndex: 2,
        }}
      >
        <div className="max-w-2xl mx-auto pb-3">
          <div className="flex items-center justify-between mb-3">
            <h1 className="text-2xl font-bold truncate" style={{ letterSpacing: '-0.4px' }}>{title}</h1>
            <div className="flex items-center gap-2 flex-shrink-0">
              {mode !== 'upcoming' && !searching && (
                <>
                  <button onClick={() => step(-1)} className="rounded-full flex items-center justify-center" style={navBtn} aria-label="Previous">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M9 2L4 7l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                  <button
                    onClick={() => setCursor(new Date())}
                    className="rounded-full px-3 text-xs font-semibold"
                    style={{ ...navBtn, width: 'auto' }}
                  >
                    Today
                  </button>
                  <button onClick={() => step(1)} className="rounded-full flex items-center justify-center" style={navBtn} aria-label="Next">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M5 2l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                </>
              )}
              <button onClick={closeCalendar} className="rounded-full flex items-center justify-center" style={navBtn} aria-label="Close calendar">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>
          </div>

          {searching ? (
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') closeSearch();
                  }}
                  placeholder="Search events"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCorrect="off"
                  className="w-full pl-4 pr-10 py-2.5 rounded-xl outline-none"
                  style={{
                    backgroundColor: theme.surfaceAlt, color: theme.textPrimary, fontSize: 17,
                    border: `1px solid ${theme.border}`, WebkitAppearance: 'none', appearance: 'none',
                  }}
                />
                {query && (
                  <button
                    onClick={() => { setQuery(''); searchRef.current?.focus(); }}
                    aria-label="Clear search"
                    className="absolute right-1 top-1/2 flex items-center justify-center"
                    style={{ width: 36, height: 36, transform: 'translateY(-50%)', color: theme.textSecondary }}
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                  </button>
                )}
              </div>
              <button onClick={closeSearch} className="text-base font-medium px-1 flex-shrink-0" style={{ color: theme.accent }}>
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex flex-1 min-w-0 rounded-xl p-0.5" style={{ backgroundColor: theme.surfaceAlt }}>
              {MODES.map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setMode(id)}
                  className="flex-1 py-1.5 rounded-lg text-sm font-semibold"
                  style={{
                    backgroundColor: mode === id ? theme.surface : 'transparent',
                    color: mode === id ? theme.textPrimary : theme.textSecondary,
                    boxShadow: mode === id ? '0 1px 3px rgba(0,0,0,0.12)' : 'none',
                  }}
                >
                  {label}
                </button>
              ))}
              </div>
              <button
                onClick={() => setSearching(true)}
                aria-label="Search events"
                className="rounded-full flex items-center justify-center flex-shrink-0"
                style={navBtn}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="4.8" stroke="currentColor" strokeWidth="1.8" /><path d="M10.6 10.6L14 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-4" style={{ paddingBottom: 'calc(7rem + env(safe-area-inset-bottom))' }}>
        {eventsError && (
          <div className="px-4 py-2.5 rounded-2xl text-sm font-medium mb-3" style={{ backgroundColor: theme.nudgeBg, border: `1px solid ${theme.nudgeBorder}`, color: theme.nudgeText }}>
            Events cannot sync right now.
          </div>
        )}
        <div key={searching ? 'search' : mode} className="view-fade">
          {searching && renderSearch()}
          {!searching && mode === 'month' && renderMonth()}
          {!searching && mode === 'week' && renderWeek()}
          {!searching && mode === 'day' && renderDay()}
          {!searching && mode === 'upcoming' && renderUpcoming()}
        </div>
      </main>

      <button
        onClick={() => onAddEvent(mode === 'upcoming' ? today : cursorKey)}
        aria-label="Add event"
        className="fixed flex items-center justify-center rounded-full"
        style={{
          width: 56, height: 56, backgroundColor: theme.accent,
          bottom: 'calc(1.75rem + env(safe-area-inset-bottom))', right: '1.25rem',
          boxShadow: `0 4px 16px ${theme.accentShadow}`,
        }}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none"><path d="M11 3v16M3 11h16" stroke="#000" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}
