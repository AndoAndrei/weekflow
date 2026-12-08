// useReminders.js
// WeekFlow
// Author: Andrei Ando
//
// One small doc per upcoming reminder at reminders/{uid}_{key}.
// A one-off event uses its id as the key. A repeating event has one doc per
// upcoming occurrence (key eventId_date, the next 14). The Cloudflare Worker
// sends the push and deletes the doc afterwards.
//
// This device remembers what it wrote for each series (localStorage), so
// topping up only writes what is missing.

import { useCallback } from 'react';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  reminderSendAt, reminderBody, reminderKey, upcomingReminders, reminderSig,
} from '../utils/reminderUtils';

const recName = (uid, id) => `weekflow_rem_${uid}_${id}`;
function readRec(uid, id) {
  try {
    const raw = localStorage.getItem(recName(uid, id));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeRec(uid, id, rec) {
  try {
    localStorage.setItem(recName(uid, id), JSON.stringify(rec));
  } catch { /* storage full or blocked, harmless */ }
}
function clearRec(uid, id) {
  try {
    localStorage.removeItem(recName(uid, id));
  } catch { /* harmless */ }
}

export default function useReminders(uid) {
  const deleteKey = useCallback((key) => {
    deleteDoc(doc(db, 'reminders', `${uid}_${key}`)).catch((e) =>
      console.error('WeekFlow: reminder delete failed', e)
    );
  }, [uid]);

  const writeOne = useCallback((key, ev, sendAt) => {
    setDoc(doc(db, 'reminders', `${uid}_${key}`), {
      uid,
      eventId: ev.id,
      sendAt,
      title: ev.title,
      body: reminderBody(ev),
      tag: key,
    }).catch((e) => console.error('WeekFlow: reminder save failed', e));
  }, [uid]);

  // Every key this device may have written for a series, plus what the old version of it implies
  const knownKeys = useCallback((id, previous) => {
    const keys = new Set(readRec(uid, id)?.ids || []);
    upcomingReminders(previous).forEach((r) => keys.add(r.key));
    return keys;
  }, [uid]);

  // Removes the reminders of a deleted event. Pass the event as it was, if known.
  const removeReminder = useCallback((eventId, previous) => {
    deleteKey(eventId);
    knownKeys(eventId, previous).forEach(deleteKey);
    clearRec(uid, eventId);
  }, [uid, deleteKey, knownKeys]);

  // Call after an event is saved. Creates, updates or removes its reminders.
  // Pass the event as it was before the save, if there was one.
  const syncReminder = useCallback((ev, previous) => {
    if (!ev.repeat) {
      // A one-off. If it used to be a series, clear the series reminders.
      if (previous?.repeat || readRec(uid, ev.id)) {
        knownKeys(ev.id, previous).forEach(deleteKey);
        clearRec(uid, ev.id);
      }
      const sendAt = reminderSendAt(ev);
      if (sendAt == null || sendAt <= Date.now()) {
        deleteKey(ev.id);
        return;
      }
      writeOne(ev.id, ev, sendAt);
      return;
    }
    // A series
    deleteKey(ev.id); // in case it used to be a one-off
    const stale = knownKeys(ev.id, previous);
    const targets = upcomingReminders(ev);
    targets.forEach((r) => {
      stale.delete(r.key);
      writeOne(r.key, r.occ, r.sendAt);
    });
    stale.forEach(deleteKey);
    writeRec(uid, ev.id, { sig: reminderSig(ev), ids: targets.map((r) => r.key) });
  }, [uid, deleteKey, writeOne, knownKeys]);

  // Keeps every series topped up with its next 14 reminders. Cheap when nothing is missing.
  const topUpReminders = useCallback((events) => {
    events.filter((e) => e.repeat).forEach((ev) => {
      const rec = readRec(uid, ev.id);
      const sig = reminderSig(ev);
      const targets = upcomingReminders(ev);
      const have = new Set(rec && rec.sig === sig ? rec.ids : []);
      const fresh = targets.filter((r) => !have.has(r.key));
      const stale = (rec ? rec.ids : []).filter((k) => !targets.some((r) => r.key === k));
      // Same version of the series: stale ids are past or sent. Different version: remove them.
      if (rec && rec.sig !== sig) stale.forEach(deleteKey);
      if (!fresh.length && rec && rec.sig === sig) return;
      fresh.forEach((r) => writeOne(r.key, r.occ, r.sendAt));
      writeRec(uid, ev.id, { sig, ids: targets.map((r) => r.key) });
    });
  }, [uid, deleteKey, writeOne]);

  // A reminder due in one minute, to check the whole chain works
  const sendTest = useCallback(() => {
    return setDoc(doc(db, 'reminders', `${uid}_test`), {
      uid,
      eventId: 'test',
      sendAt: Date.now() + 60000,
      title: 'WeekFlow test',
      body: 'Notifications are working.',
      tag: 'test',
    });
  }, [uid]);

  return { syncReminder, removeReminder, topUpReminders, sendTest };
}
