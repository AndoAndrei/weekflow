// NotificationSetting.jsx
// WeekFlow
// Author: Andrei Ando
//
// Turns notifications on or off for this device. The push subscription is saved at
// users/{uid}/devices/{id}, which is where the Worker looks when a reminder is due.

import React, { useState, useEffect } from 'react';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useTheme } from '../theme';

// Public key, safe to keep in the app
const VAPID_PUBLIC = 'BFPYkecWTc2Xu9IzBuSb-L2dgiIZ1GTrkcA3BfwGdAVDvHv2yeBb2HwtT6_zUa28vz5zF7CBVDt0szXNNgwVKbc';

function toKey(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function deviceId(endpoint) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

async function saveDevice(uid, sub) {
  const j = sub.toJSON();
  const id = await deviceId(sub.endpoint);
  await setDoc(doc(db, 'users', uid, 'devices', id), {
    endpoint: sub.endpoint,
    p256dh: j.keys.p256dh,
    auth: j.keys.auth,
    updatedAt: new Date().toISOString(),
  });
}

export default function NotificationSetting({ uid, onSendTest }) {
  const theme = useTheme();
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const [status, setStatus] = useState(supported ? 'checking' : 'unsupported'); // checking, unsupported, off, on, blocked
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // On open: if already allowed and subscribed, make sure this device is saved
  useEffect(() => {
    if (!supported) return;
    (async () => {
      try {
        if (Notification.permission === 'denied') { setStatus('blocked'); return; }
        if (Notification.permission !== 'granted') { setStatus('off'); return; }
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await saveDevice(uid, sub);
          setStatus('on');
        } else {
          setStatus('off');
        }
      } catch (err) {
        setStatus('off');
      }
    })();
  }, [uid]);

  const enable = async () => {
    setBusy(true);
    setMsg('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setStatus(perm === 'denied' ? 'blocked' : 'off');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: toKey(VAPID_PUBLIC),
      }));
      await saveDevice(uid, sub);
      setStatus('on');
    } catch (err) {
      setMsg('Could not turn on: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMsg('');
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await deleteDoc(doc(db, 'users', uid, 'devices', await deviceId(sub.endpoint)));
        await sub.unsubscribe();
      }
      setStatus('off');
    } catch (err) {
      setMsg('Could not turn off: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    try {
      await onSendTest();
      setMsg('Test queued. It arrives in about a minute. Close the app to see it.');
    } catch (err) {
      setMsg('Test failed: ' + err.message);
    }
  };

  const btn = { backgroundColor: theme.surfaceAlt, color: theme.textPrimary };

  return (
    <div className="px-4 py-3 rounded-2xl flex flex-col gap-2" style={{ backgroundColor: theme.surface, border: `0.5px solid ${theme.borderStrong}` }}>
      <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>Notifications</p>

      {status === 'unsupported' && (
        <p className="text-xs" style={{ color: theme.textSecondary }}>
          Not available here. On iPhone or iPad, add WeekFlow to the Home Screen and open it from there.
        </p>
      )}
      {status === 'blocked' && (
        <p className="text-xs" style={{ color: theme.textSecondary }}>
          Notifications are blocked. Allow them for WeekFlow in the Settings app, then reopen WeekFlow.
        </p>
      )}
      {status === 'off' && (
        <button onClick={enable} disabled={busy} className="text-sm px-3 py-2 rounded-xl font-semibold" style={{ backgroundColor: theme.accent, color: '#000', opacity: busy ? 0.5 : 1 }}>
          Turn on for this device
        </button>
      )}
      {status === 'on' && (
        <>
          <p className="text-xs" style={{ color: theme.textSecondary }}>On for this device.</p>
          <div className="flex gap-2">
            <button onClick={test} className="flex-1 text-sm px-3 py-2 rounded-xl" style={btn}>Send a test</button>
            <button onClick={disable} disabled={busy} className="flex-1 text-sm px-3 py-2 rounded-xl" style={btn}>Turn off</button>
          </div>
        </>
      )}
      {msg && <p className="text-xs" style={{ color: theme.textSecondary }}>{msg}</p>}
    </div>
  );
}
