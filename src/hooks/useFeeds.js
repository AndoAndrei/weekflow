// External calendars. Kept apart from personal events: never saved, backed up,
// reminded or turned into tasks. Only the on/off choice goes to Firestore.
import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

const URL = 'https://www.gov.uk/bank-holidays.json';
const CACHE = 'weekflow_feed_holidays';
const MAX_AGE = 12 * 60 * 60 * 1000;

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE)) || null; } catch { return null; }
}

export function useFeeds(uid) {
  const [showHolidays, setShow] = useState(true);
  const [cache, setCache] = useState(readCache);
  const [failed, setFailed] = useState(false);

  useEffect(() => onSnapshot(
    doc(db, 'users', uid, 'settings', 'feeds'),
    (snap) => setShow(snap.data()?.holidays !== false),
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

  return { feedEvents, showHolidays, setShowHolidays, failed, updatedAt: cache?.at };
}
