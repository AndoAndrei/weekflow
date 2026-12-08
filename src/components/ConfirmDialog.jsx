// ConfirmDialog.jsx
// WeekFlow
// Author: Andrei Ando
//
// A themed pop-up that replaces the plain system confirm box.
//   const confirm = useConfirm();
//   const ok = await confirm({ title, message, confirmLabel, cancelLabel, destructive });
// It resolves true when the action button is tapped, false for anything else
// (Cancel, tapping outside, Escape).
// With choices: [{ label, value, destructive }] it shows those buttons stacked above
// Cancel and resolves with the chosen value (or false).

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { useTheme } from '../theme';

const ConfirmContext = createContext(null);

export function useConfirm() {
  const fn = useContext(ConfirmContext);
  // Falls back to the system box if used outside the provider
  return fn || (async ({ title, message }) => window.confirm(message ? `${title}\n\n${message}` : title));
}

function Dialog({ options, onResult }) {
  const theme = useTheme();
  const {
    title, message, confirmLabel = 'OK', cancelLabel = 'Cancel', destructive = false, choices,
  } = options;

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onResult(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onResult]);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center px-8 backdrop-enter"
      style={{ zIndex: 70, backgroundColor: 'rgba(0,0,0,0.5)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onResult(false); }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="dialog-enter w-full rounded-3xl overflow-hidden"
        style={{
          maxWidth: 340,
          backgroundColor: theme.surface,
          border: `1px solid ${theme.borderStrong}`,
          boxShadow: '0 12px 40px rgba(0,0,0,0.35)',
        }}
      >
        <div className="px-5 pt-5 pb-4 text-center">
          <h2 className="text-lg font-bold" style={{ color: theme.textPrimary }}>{title}</h2>
          {message && (
            <p className="text-sm mt-1.5" style={{ color: theme.textSecondary }}>{message}</p>
          )}
        </div>
        {choices ? (
          <div style={{ borderTop: `1px solid ${theme.separator}` }}>
            {choices.map((c) => (
              <button
                key={c.value}
                onClick={() => onResult(c.value)}
                className="w-full py-3.5 text-base font-semibold active:opacity-60"
                style={{ color: c.destructive ? theme.delete : theme.textPrimary, borderBottom: `1px solid ${theme.separator}` }}
              >
                {c.label}
              </button>
            ))}
            <button
              onClick={() => onResult(false)}
              className="w-full py-3.5 text-base font-medium active:opacity-60"
              style={{ color: theme.textSecondary }}
            >
              {cancelLabel}
            </button>
          </div>
        ) : (
          <div className="flex" style={{ borderTop: `1px solid ${theme.separator}` }}>
            <button
              onClick={() => onResult(false)}
              className="flex-1 py-3.5 text-base font-medium active:opacity-60"
              style={{ color: theme.textSecondary, borderRight: `1px solid ${theme.separator}` }}
            >
              {cancelLabel}
            </button>
            <button
              onClick={() => onResult(true)}
              className="flex-1 py-3.5 text-base font-semibold active:opacity-60"
              style={{ color: destructive ? theme.delete : theme.textPrimary }}
            >
              {confirmLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmProvider({ children }) {
  const [options, setOptions] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((opts) => new Promise((resolve) => {
    // A new request while one is open counts as a cancel of the old one
    if (resolver.current) resolver.current(false);
    resolver.current = resolve;
    setOptions(opts);
  }), []);

  const handleResult = useCallback((ok) => {
    const r = resolver.current;
    resolver.current = null;
    setOptions(null);
    if (r) r(ok);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && <Dialog options={options} onResult={handleResult} />}
    </ConfirmContext.Provider>
  );
}
