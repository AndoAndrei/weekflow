// useReminders.js
// WeekFlow
// Author: Andrei Ando
//
// One small doc per upcoming reminder at reminders/{uid}_{eventId}.
// The Cloudflare Worker sends the push and deletes the doc afterwards.

import { useCallback } from 'react';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { reminderSendAt, reminderBody } from '../utils/reminderUtils';

export default function useReminders(uid) {
  const removeReminder = useCallback((eventId) => {
    deleteDoc(doc(db, 'reminders', `${uid}_${eventId}`)).catch((e) =>
      console.error('WeekFlow: reminder delete failed', e)
    );
  }, [uid]);

  // Call after an event is saved. Creates, updates or removes its reminder.
  const syncReminder = useCallback((ev) => {
    const sendAt = reminderSendAt(ev);
    if (sendAt == null || sendAt <= Date.now()) {
      removeReminder(ev.id);
      return;
    }
    setDoc(doc(db, 'reminders', `${uid}_${ev.id}`), {
      uid,
      eventId: ev.id,
      sendAt,
      title: ev.title,
      body: reminderBody(ev),
      tag: ev.id,
    }).catch((e) => console.error('WeekFlow: reminder save failed', e));
  }, [uid, removeReminder]);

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

  return { syncReminder, removeReminder, sendTest };
}
