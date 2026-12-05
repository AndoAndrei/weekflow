// PushTest.jsx
// WeekFlow
// Author: Andrei Ando
//
// Temporary test card. Subscribes this device to push and shows the
// subscription text to copy into the Cloudflare Worker. Remove after the test.

import React, { useState } from 'react';
import { useTheme } from '../theme';

// Paste your VAPID public key between the quotes (the "publicKey" value).
const VAPID_PUBLIC = 'BFPYkecWTc2Xu9IzBuSb-L2dgiIZ1GTrkcA3BfwGdAVDvHv2yeBb2HwtT6_zUa28vz5zF7CBVDt0szXNNgwVKbc';

function toKey(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export default function PushTest() {
  const theme = useTheme();
  const [msg, setMsg] = useState('');
  const [sub, setSub] = useState('');

  const enable = async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        setMsg('Push is not available here. Open the home screen app.');
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setMsg('Permission was not granted.');
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const s = existing || (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: toKey(VAPID_PUBLIC),
      }));
      setSub(JSON.stringify(s.toJSON()));
      setMsg('Subscribed. Copy the text below.');
    } catch (err) {
      setMsg('Error: ' + err.message);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sub);
      setMsg('Copied.');
    } catch (err) {
      setMsg('Select the text and copy it.');
    }
  };

  return (
    <div className="px-4 py-3 rounded-2xl flex flex-col gap-2" style={{ backgroundColor: theme.surface, border: `0.5px solid ${theme.borderStrong}` }}>
      <p className="text-sm font-medium" style={{ color: theme.textPrimary }}>Push test</p>
      <button onClick={enable} className="text-sm px-3 py-2 rounded-xl font-semibold" style={{ backgroundColor: theme.accent, color: '#000' }}>
        Enable notifications
      </button>
      {sub && (
        <>
          <textarea
            readOnly
            value={sub}
            rows={4}
            onFocus={(e) => e.target.select()}
            className="text-xs p-2 rounded-xl w-full"
            style={{ backgroundColor: theme.surfaceAlt, color: theme.textPrimary }}
          />
          <button onClick={copy} className="text-sm px-3 py-2 rounded-xl" style={{ backgroundColor: theme.surfaceAlt, color: theme.textPrimary }}>
            Copy
          </button>
        </>
      )}
      {msg && <p className="text-xs" style={{ color: theme.textSecondary }}>{msg}</p>}
    </div>
  );
}
