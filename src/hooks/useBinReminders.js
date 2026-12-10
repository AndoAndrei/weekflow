// Bin reminders at 19:00 the evening before. What has been written is kept in
// users/{uid}/settings/binReminders, so every device can clear moved dates.
import { useEffect, useState } from 'react';
import { deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

const AHEAD = 14;

function sendAtFor(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d - 1, 19, 0).getTime();
}

export function useBinReminders(uid, enabled, collections) {
  const [saved, setSaved] = useState(null); // null until loaded

  useEffect(() => onSnapshot(
    doc(db, 'users', uid, 'settings', 'binReminders'),
    (snap) => setSaved(snap.data()?.dates || {}),
    () => {},
  ), [uid]);

  useEffect(() => {
    // enabled is null while settings load; never clear because a feed is still loading
    if (saved === null || enabled === null || (enabled && !collections.length)) return;
    const now = Date.now();
    const wanted = {};
    if (enabled) {
      collections.filter((c) => sendAtFor(c.date) > now)
        .sort((a, b) => a.date.localeCompare(b.date))
        .forEach((c) => {
          if (wanted[c.date]) wanted[c.date] += `, ${c.title}`;
          else if (Object.keys(wanted).length < AHEAD) wanted[c.date] = c.title;
        });
    }
    const ref = (date) => doc(db, 'reminders', `${uid}_bin_${date}`);
    const gone = Object.keys(saved).filter((d) => !wanted[d]);
    const changed = Object.keys(wanted).filter((d) => saved[d] !== wanted[d]);
    if (!gone.length && !changed.length) return;
    const writes = [
      ...gone.filter((d) => sendAtFor(d) > now).map((d) => deleteDoc(ref(d))),
      ...changed.map((d) => setDoc(ref(d), {
        uid, eventId: `bin_${d}`, sendAt: sendAtFor(d), title: 'Bins tomorrow', body: wanted[d], tag: `bin_${d}`,
      })),
    ];
    Promise.all(writes)
      .then(() => setDoc(doc(db, 'users', uid, 'settings', 'binReminders'), { dates: wanted }))
      .catch((err) => console.warn('bin reminders', err));
  }, [uid, enabled, collections, saved]);
}
