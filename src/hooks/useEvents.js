// useEvents.js
// WeekFlow
// Author: Andrei Ando
//
// Events live in Firestore at users/{uid}/events/{eventId}.
// A live listener keeps every device up to date.

import { useState, useEffect, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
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

  return { events, ready, error, saveEvent, patchEvent, deleteEvent };
}
