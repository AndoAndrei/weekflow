// useEvents.js
// WeekFlow
// Author: Andrei Ando
//
// Events live in Firestore at users/{uid}/events/{eventId}.
// A live listener keeps every device up to date.

import { useState, useEffect, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';

const clean = (o) => JSON.parse(JSON.stringify(o));

export default function useEvents(uid) {
  const [events, setEvents] = useState([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!uid) return undefined;
    const unsub = onSnapshot(
      collection(db, 'users', uid, 'events'),
      (snap) => {
        setEvents(snap.docs.map((d) => ({ ...d.data(), id: d.id })));
        setReady(true);
        setError(false);
      },
      (err) => {
        console.error('WeekFlow: events listener failed', err);
        setError(true);
      }
    );
    return unsub;
  }, [uid]);

  const saveEvent = useCallback((ev) => {
    setDoc(doc(db, 'users', uid, 'events', ev.id), clean(ev)).catch((e) =>
      console.error('WeekFlow: event save failed', e)
    );
  }, [uid]);

  const patchEvent = useCallback((id, fields) => {
    setDoc(doc(db, 'users', uid, 'events', id), clean(fields), { merge: true }).catch((e) =>
      console.error('WeekFlow: event update failed', e)
    );
  }, [uid]);

  const deleteEvent = useCallback((id) => {
    deleteDoc(doc(db, 'users', uid, 'events', id)).catch((e) =>
      console.error('WeekFlow: event delete failed', e)
    );
  }, [uid]);

  // Replace every cloud event with the given list (backup restore).
  // Returns the ids of events that were removed.
  const restoreEvents = useCallback((list) => {
    const keep = new Set(list.map((e) => e.id));
    const removed = events.filter((e) => !keep.has(e.id)).map((e) => e.id);
    const ops = [
      ...list.map((ev) => ({ type: 'set', ev })),
      ...removed.map((id) => ({ type: 'del', id })),
    ];
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      ops.slice(i, i + 400).forEach((op) => {
        if (op.type === 'set') batch.set(doc(db, 'users', uid, 'events', op.ev.id), clean(op.ev));
        else batch.delete(doc(db, 'users', uid, 'events', op.id));
      });
      batch.commit().catch((e) => console.error('WeekFlow: events restore failed', e));
    }
    return removed;
  }, [uid, events]);

  return { events, ready, error, saveEvent, patchEvent, deleteEvent, restoreEvents };
}
