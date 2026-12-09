// EventSheet.jsx
// WeekFlow
// Author: Andrei Ando

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useTheme } from '../theme';
import useDarkMode from '../hooks/useDarkMode';
import {
  EVENT_COLORS, DEFAULT_COLOR, eventColor, REPEAT_OPTIONS, parseKey, addDays, addMonths,
} from '../utils/calendarUtils';
import { todayKey, toDateKey } from '../utils/weekUtils';
import { REMIND_OPTIONS, DEFAULT_REMIND } from '../utils/reminderUtils';
import useSheetDrag from '../hooks/useSheetDrag';
import { useConfirm } from './ConfirmDialog';
import { parseQuickAdd, quickAddPreview } from '../utils/quickAdd';

function Row({ label, children }) {
  const theme = useTheme();
  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <span className="text-base" style={{ color: theme.textPrimary }}>{label}</span>
      {children}
    </div>
  );
}

function Switch({ on, onChange, label }) {
  const theme = useTheme();
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className="relative flex-shrink-0 rounded-full"
      style={{
        width: 51, height: 31,
        backgroundColor: on ? theme.success : theme.surfaceAlt,
        border: `1px solid ${theme.border}`,
        transition: 'background-color 200ms ease',
      }}
    >
      <span
        className="absolute rounded-full"
        style={{
          top: 1, left: on ? 21 : 1, width: 27, height: 27,
          backgroundColor: '#fff',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
          transition: 'left 200ms ease',
        }}
      />
    </button>
  );
}

// End time follows the start by one hour, capped at the end of the day.
function oneHourAfter(time) {
  const [h, m] = time.split(':').map(Number);
  if (h >= 23) return '23:59';
  return `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export default function EventSheet({ event, defaultDate, onSave, onDelete, onClose }) {
  const theme = useTheme();
  const isDark = useDarkMode();
  const editing = !!event;
  // An occurrence of a repeating event carries the stored series. A one-off is its own series.
  const series = event?.series || event || null;
  const occDate = event?.occDate || null;
  const wasSeries = !!series?.repeat;
  const titleRef = useRef(null);
  const quickRef = useRef(null);

  const [title, setTitle] = useState(event?.title || '');
  const [date, setDate] = useState(event?.date || defaultDate || todayKey());
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [start, setStart] = useState(event?.start || '09:00');
  const [end, setEnd] = useState(event?.end || '10:00');
  const [color, setColor] = useState(event?.color || DEFAULT_COLOR);
  const [notes, setNotes] = useState(event?.notes || '');
  const [alsoTask, setAlsoTask] = useState(event?.alsoTask ?? false);
  const [remind, setRemind] = useState(event ? (event.remind ?? null) : DEFAULT_REMIND); // minutes before, or null. New events start at 30.
  const [repeat, setRepeat] = useState(series?.repeat || '');
  const [repeatUntil, setRepeatUntil] = useState(series?.repeatUntil || ''); // empty means never ends

  // Quick add: type a line like "Dentist Friday 3pm", press Return to fill the form
  const [quick, setQuick] = useState('');
  const quickParsed = useMemo(() => parseQuickAdd(quick), [quick]);
  const applyQuick = () => {
    if (!quick.trim()) return;
    const p = parseQuickAdd(quick);
    if (p.title) setTitle(p.title);
    if (p.repeat) setRepeat(p.repeat);
    if (p.remind !== undefined) setRemind(p.remind);
    if (p.found) {
      setDate(p.date);
      setAllDay(p.allDay);
      if (!p.allDay) {
        setStart(p.start);
        setEnd(p.end);
      }
    }
    setQuick('');
    // Date missing from the line: go to the title so it can be checked
    if (!p.found && !p.repeat) titleRef.current?.focus();
  };

  useEffect(() => {
    if (editing) return undefined;
    const t = setTimeout(() => quickRef.current?.focus(), 320);
    return () => clearTimeout(t);
  }, [editing]);

  // What the form held when it opened, to tell whether anything was changed
  const initial = useRef({
    title: event?.title || '',
    date: event?.date || defaultDate || todayKey(),
    allDay: event?.allDay ?? false,
    start: event?.start || '09:00',
    end: event?.end || '10:00',
    color: event?.color || DEFAULT_COLOR,
    notes: event?.notes || '',
    alsoTask: event?.alsoTask ?? false,
    remind: event ? (event.remind ?? null) : DEFAULT_REMIND,
    repeat: series?.repeat || '',
    repeatUntil: series?.repeatUntil || '',
  });
  const isDirty = () => {
    const i = initial.current;
    return quick.trim() !== '' || title !== i.title || date !== i.date || allDay !== i.allDay
      || start !== i.start || end !== i.end || color !== i.color || notes !== i.notes
      || alsoTask !== i.alsoTask || remind !== i.remind
      || repeat !== i.repeat || repeatUntil !== i.repeatUntil;
  };

  // Closing with changes asks first, an untouched sheet just closes
  const confirm = useConfirm();
  const { requestClose, sheetStyle, backdropStyle, handleProps } = useSheetDrag({
    onClose,
    canClose: () => !isDirty() || confirm({
      title: editing ? 'Discard your changes?' : 'Discard this event?',
      confirmLabel: 'Discard', cancelLabel: 'Keep editing', destructive: true,
    }),
  });

  const handleBackdrop = (e) => { if (e.target === e.currentTarget) requestClose(); };

  const dayDiff = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);

  const handleSave = async () => {
    if (!title.trim() || !date) return;
    const safeEnd = !allDay && end < start ? start : end;
    const form = {
      title: title.trim(),
      date,
      allDay,
      start: allDay ? '' : start,
      end: allDay ? '' : safeEnd,
      color,
      notes: notes.trim(),
      alsoTask,
      remind,
    };
    const until = repeat && repeatUntil ? (repeatUntil < date ? date : repeatUntil) : '';

    // New event, or a one-off event (it may become a series here)
    if (!wasSeries) {
      onSave({
        id: event?.id || uuidv4(),
        ...form,
        ...(repeat ? { repeat, repeatUntil: until || null, skip: [], overrides: {} } : {}),
        taskCreated: event?.taskCreated || false,
        createdAt: event?.createdAt || new Date().toISOString(),
      });
      onClose();
      return;
    }

    // A series. Work out what changed from what the form held when it opened.
    const i = initial.current;
    const before = {
      title: i.title, date: i.date, allDay: i.allDay,
      start: i.allDay ? '' : i.start, end: i.allDay ? '' : i.end,
      color: i.color, notes: i.notes, alsoTask: i.alsoTask, remind: i.remind,
    };
    const changed = {};
    Object.keys(form).forEach((k) => { if (form[k] !== before[k]) changed[k] = form[k]; });
    const ruleChanged = repeat !== i.repeat || until !== i.repeatUntil;
    if (!Object.keys(changed).length && !ruleChanged) { onClose(); return; }

    let scope = 'all';
    if (!ruleChanged) {
      scope = await confirm({
        title: 'Edit repeating event',
        message: 'Apply your changes to:',
        choices: [
          { label: 'This event only', value: 'this' },
          { label: 'All events', value: 'all' },
        ],
      });
      if (!scope) return;
    }

    if (scope === 'this') {
      onSave({
        ...series,
        overrides: { ...(series.overrides || {}), [occDate]: { ...(series.overrides?.[occDate] || {}), ...changed } },
      });
      onClose();
      return;
    }

    // All events
    const { date: newDate, ...rest } = changed;
    const delta = newDate ? dayDiff(i.date, newDate) : 0;
    const next = { ...series, ...rest };
    let overrides = { ...(series.overrides || {}) };
    if (delta) {
      next.date = toDateKey(addDays(parseKey(series.date), delta));
      if (series.repeatUntil) next.repeatUntil = toDateKey(addDays(parseKey(series.repeatUntil), delta));
      next.skip = [];
      overrides = {};
    } else if (overrides[occDate]) {
      const o = { ...overrides[occDate] };
      Object.keys(rest).forEach((k) => delete o[k]);
      if (Object.keys(o).length) overrides[occDate] = o; else delete overrides[occDate];
    }
    if (ruleChanged) {
      next.skip = [];
      overrides = {};
      if (repeat) {
        next.repeat = repeat;
        next.repeatUntil = until || null;
      }
    }
    if (ruleChanged && !repeat) {
      delete next.repeat; delete next.repeatUntil; delete next.skip; delete next.overrides;
    } else {
      next.overrides = overrides;
    }
    onSave(next);
    onClose();
  };

  const handleDelete = async () => {
    if (wasSeries) {
      const scope = await confirm({
        title: 'Delete repeating event',
        choices: [
          { label: 'This event only', value: 'this', destructive: true },
          { label: 'All events', value: 'all', destructive: true },
        ],
      });
      if (!scope) return;
      if (scope === 'this') {
        const overrides = { ...(series.overrides || {}) };
        delete overrides[occDate];
        onSave({ ...series, skip: [...(series.skip || []), occDate], overrides });
      } else {
        onDelete(series.id);
      }
      onClose();
      return;
    }
    const ok = await confirm({
      title: 'Delete this event?', confirmLabel: 'Delete', destructive: true,
    });
    if (ok) {
      onDelete(event.id);
      onClose();
    }
  };

  const field = {
    backgroundColor: theme.surfaceAlt,
    color: theme.textPrimary,
    fontSize: 17,
    border: `1px solid ${theme.border}`,
    colorScheme: isDark ? 'dark' : 'light',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end backdrop-enter"
      style={{ backgroundColor: 'rgba(0,0,0,0.5)', ...backdropStyle }}
      onClick={handleBackdrop}
    >
      <div
        className="w-full sheet-enter rounded-t-3xl px-5 pt-5"
        style={{
          backgroundColor: theme.bg,
          paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))',
          maxWidth: 680,
          margin: '0 auto',
          maxHeight: '92vh',
          overflowY: 'auto',
          borderTop: `1px solid ${theme.borderStrong}`,
          ...sheetStyle,
        }}
      >
        <div className="flex justify-center -mt-5 pt-5 pb-4" {...handleProps}>
          <div className="w-10 h-1 rounded-full" style={{ backgroundColor: theme.textTertiary }} />
        </div>
        <h2 className="text-xl font-bold mb-4" style={{ color: theme.textPrimary }}>
          {editing ? 'Edit Event' : 'New Event'}
        </h2>

        {!editing && (
          <div className="mb-4">
            <div className="flex gap-2">
              <input
                ref={quickRef}
                type="text"
                value={quick}
                onChange={(e) => setQuick(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') applyQuick(); }}
                placeholder="Quick add: Dentist Friday 3pm"
                enterKeyHint="go"
                className="flex-1 min-w-0 px-4 py-3.5 rounded-xl outline-none"
                style={field}
              />
              <button
                onClick={applyQuick}
                disabled={!quick.trim()}
                className="px-4 rounded-xl text-base font-semibold flex-shrink-0"
                style={{ backgroundColor: theme.accent, color: '#000', opacity: quick.trim() ? 1 : 0.4 }}
              >
                Fill
              </button>
            </div>
            {quick.trim() && (
              <p className="text-xs mt-1.5 px-1" style={{ color: theme.textSecondary }}>
                {quickAddPreview(quickParsed)
                  ? `${quickParsed.title} · ${quickAddPreview(quickParsed)}`
                  : 'No date or time found, it will be used as the title.'}
              </p>
            )}
          </div>
        )}

        <input
          ref={titleRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); }}
          placeholder="Event title"
          className="w-full mb-4 px-4 py-3.5 rounded-xl outline-none"
          style={field}
        />

        <Row label="Date">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 rounded-xl outline-none"
            style={field}
          />
        </Row>

        <Row label="All day">
          <Switch on={allDay} onChange={setAllDay} label="All day" />
        </Row>

        {!allDay && (
          <>
            <Row label="Starts">
              <input
                type="time"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (e.target.value) setEnd(oneHourAfter(e.target.value));
                }}
                className="px-3 py-2 rounded-xl outline-none"
                style={field}
              />
            </Row>
            <Row label="Ends">
              <input
                type="time"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="px-3 py-2 rounded-xl outline-none"
                style={field}
              />
            </Row>
          </>
        )}

        <Row label="Repeat">
          <select
            value={repeat}
            onChange={(e) => {
              setRepeat(e.target.value);
              if (!e.target.value) setRepeatUntil('');
            }}
            className="px-3 py-2 rounded-xl outline-none"
            style={field}
          >
            {REPEAT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Row>
        {repeat && (
          <Row label="End repeat">
            <select
              value={repeatUntil ? 'date' : 'never'}
              onChange={(e) => setRepeatUntil(
                e.target.value === 'date'
                  ? toDateKey(addMonths(parseKey(date), repeat === 'yearly' ? 36 : 6))
                  : ''
              )}
              className="px-3 py-2 rounded-xl outline-none"
              style={field}
            >
              <option value="never">Never</option>
              <option value="date">On date</option>
            </select>
          </Row>
        )}
        {repeat && repeatUntil && (
          <Row label="Last day">
            <input
              type="date"
              value={repeatUntil}
              min={date}
              onChange={(e) => setRepeatUntil(e.target.value)}
              className="px-3 py-2 rounded-xl outline-none"
              style={field}
            />
          </Row>
        )}

        <Row label="Reminder">
          <select
            value={remind == null ? '' : String(remind)}
            onChange={(e) => setRemind(e.target.value === '' ? null : Number(e.target.value))}
            className="px-3 py-2 rounded-xl outline-none"
            style={field}
          >
            {REMIND_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Row>
        {remind != null && allDay && (
          <p className="text-xs -mt-1 mb-3" style={{ color: theme.textSecondary }}>
            All day events count from 09:00 on the day.
          </p>
        )}

        <div className="flex items-center gap-3 mb-4 mt-1">
          {EVENT_COLORS.map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              aria-label={`Colour ${c}`}
              className="rounded-full flex-shrink-0"
              style={{
                width: 32, height: 32, backgroundColor: eventColor(c, isDark),
                boxShadow: color === c ? `0 0 0 3px ${theme.bg}, 0 0 0 5px ${eventColor(c, isDark)}` : 'none',
              }}
            />
          ))}
        </div>

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes"
          rows={3}
          className="w-full mb-4 px-4 py-3 rounded-xl outline-none resize-none"
          style={field}
        />

        <Row label="Also make it a task">
          <Switch on={alsoTask} onChange={setAlsoTask} label="Also make it a task" />
        </Row>
        {alsoTask && (
          <p className="text-xs -mt-1 mb-4" style={{ color: theme.textSecondary }}>
            It appears as a task on its day, once that week opens.
          </p>
        )}

        <button
          onClick={handleSave}
          disabled={!title.trim() || !date}
          className="w-full py-4 rounded-2xl text-base font-semibold mt-1"
          style={{ backgroundColor: theme.accent, color: '#000', opacity: title.trim() && date ? 1 : 0.4 }}
        >
          {editing ? 'Save' : 'Add Event'}
        </button>

        {editing && (
          <button
            onClick={handleDelete}
            className="w-full py-3 mt-2 text-base font-medium"
            style={{ color: theme.delete }}
          >
            Delete Event
          </button>
        )}
      </div>
    </div>
  );
}
