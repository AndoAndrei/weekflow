// External calendars. Kept apart from personal events: never saved, backed up,
// reminded or turned into tasks. Only the on/off choice goes to Firestore.
import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { parseCollections } from '../utils/icsUtils';
import { useBinReminders } from './useBinReminders';

const WASTE_URL = 'https://weekflow-push.old-queen-c1eb.workers.dev/waste?day=';
const dayKey = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

const URL = 'https://www.gov.uk/bank-holidays.json';
const CACHE = 'weekflow_feed_holidays';
const MAX_AGE = 12 * 60 * 60 * 1000;

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE)) || null; } catch { return null; }
}

function useWaste(day) {
  const [data, setData] = useState({ day: '', text: '', at: 0, failed: false });
  useEffect(() => {
    if (!day) return undefined;
    let live = true;
    const key = `weekflow_feed_waste_${day}`;
    const read = () => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
    const refresh = async () => {
      const old = read();
      if (old) setData({ day, ...old, failed: false });
      if (old && Date.now() - old.at < MAX_AGE) return;
      try {
        const res = await fetch(WASTE_URL + day);
        if (!res.ok) throw new Error(res.status);
        const next = { text: await res.text(), at: Date.now() };
        if (live) setData({ day, ...next, failed: false });
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        if (live) setData({ day, text: old?.text || '', at: old?.at || 0, failed: true });
      }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => { live = false; document.removeEventListener('visibilitychange', onVisible); };
  }, [day]);

  const events = useMemo(() => (day && data.day === day && data.text
    ? parseCollections(data.text, dayKey(-60), dayKey(365)).map((c) => ({
      id: `feed_waste_${c.date}_${c.title}`, feed: 'waste', title: c.title, date: c.date,
      allDay: true, start: '', end: '', color: '#34C759', notes: c.notes,
    })) : []), [day, data]);
  return { events, failed: data.failed };
}

export function useFeeds(uid) {
  const [wasteDay, setDay] = useState('');
  const waste = useWaste(wasteDay);
  const [binRemind, setRemind] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useBinReminders(uid, loaded ? Boolean(wasteDay && binRemind) : null, waste.events);
  const [showHolidays, setShow] = useState(true);
  const [cache, setCache] = useState(readCache);
  const [failed, setFailed] = useState(false);

  useEffect(() => onSnapshot(
    doc(db, 'users', uid, 'settings', 'feeds'),
    (snap) => {
      setShow(snap.data()?.holidays !== false);
      setDay(snap.data()?.wasteDay || '');
      setRemind(snap.data()?.binRemind === true);
      setLoaded(true);
    },
    () => {},
  ), [uid]);

  useEffect(() => {
    if (!showHolidays) return undefined;
    const refresh = async () => {
      const old = readCache();
      if (old && Date.now() - old.at < MAX_AGE) return;
      try {
        const res = await fetch(URL);
        if (!res.ok) throw new Error(res.status);
        const list = (await res.json())['england-and-wales'].events;
        const next = { at: Date.now(), list: list.map(({ title, date }) => ({ title, date })) };
        setCache(next);
        setFailed(false);
        localStorage.setItem(CACHE, JSON.stringify(next));
      } catch {
        setFailed(true);
      }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [showHolidays]);

  const feedEvents = useMemo(() => (showHolidays && cache ? cache.list.map((h) => ({
    id: `feed_bh_${h.date}`, feed: 'holidays', title: h.title, date: h.date,
    allDay: true, start: '', end: '', color: '#AF52DE', notes: 'Bank holiday',
  })) : []), [showHolidays, cache]);

  const setShowHolidays = (on) => {
    setShow(on);
    setDoc(doc(db, 'users', uid, 'settings', 'feeds'), { holidays: on }, { merge: true }).catch(() => {});
  };

  const setWasteDay = (day) => {
    setDay(day);
    setDoc(doc(db, 'users', uid, 'settings', 'feeds'), { wasteDay: day }, { merge: true }).catch(() => {});
  };

  const setBinRemind = (on) => {
    setRemind(on);
    setDoc(doc(db, 'users', uid, 'settings', 'feeds'), { binRemind: on }, { merge: true }).catch(() => {});
  };

  return { binRemind, setBinRemind, feedEvents: [...feedEvents, ...waste.events], wasteDay, setWasteDay, wasteFailed: waste.failed, showHolidays, setShowHolidays, failed, updatedAt: cache?.at };
}
