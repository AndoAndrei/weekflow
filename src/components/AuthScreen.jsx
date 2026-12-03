// AuthScreen.jsx
// WeekFlow
// Author: Andrei Ando

import React, { useState } from 'react';
import { useTheme } from '../theme';

export default function AuthScreen({ busy, error, setError, onSignIn, onSignUp }) {
  const theme = useTheme();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  const isSignUp = mode === 'signup';
  const canSubmit = email && password && (!isSignUp || code) && !busy;

  const submit = () => {
    if (!canSubmit) return;
    if (isSignUp) onSignUp(email, password, code);
    else onSignIn(email, password);
  };

  const field = {
    backgroundColor: theme.surfaceAlt,
    color: theme.textPrimary,
    fontSize: 16, // 16px stops iOS zooming into the field
  };
  const inputClass = 'w-full px-4 py-3.5 rounded-2xl mb-3 outline-none';

  return (
    <div
      className="min-h-screen flex items-center justify-center px-6"
      style={{
        backgroundColor: theme.bg,
        color: theme.textPrimary,
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif",
      }}
    >
      <div className="w-full" style={{ maxWidth: 380 }}>
        <h1 className="text-3xl font-bold mb-1" style={{ letterSpacing: '-0.5px' }}>WeekFlow</h1>
        <p className="text-sm mb-6" style={{ color: theme.textSecondary }}>
          {isSignUp ? 'Create your account' : 'Sign in to sync your tasks'}
        </p>

        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          style={field}
        />
        <input
          type="password"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
          className={inputClass}
          style={field}
        />
        {isSignUp && (
          <input
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="Invite code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
            className={inputClass}
            style={field}
          />
        )}

        {error && (
          <p className="text-sm mb-3" style={{ color: theme.delete }}>{error}</p>
        )}

        <button
          onClick={submit}
          disabled={!canSubmit}
          className="w-full py-4 rounded-2xl text-base font-semibold mb-3"
          style={{
            backgroundColor: canSubmit ? theme.accent : theme.surfaceAlt,
            color: canSubmit ? '#000' : theme.textTertiary,
          }}
        >
          {busy ? 'Please wait...' : isSignUp ? 'Create account' : 'Sign in'}
        </button>

        <button
          onClick={() => { setError(''); setMode(isSignUp ? 'signin' : 'signup'); }}
          className="w-full py-2 text-sm"
          style={{ color: theme.textSecondary }}
        >
          {isSignUp ? 'Have an account? Sign in' : 'New here? Sign up with invite code'}
        </button>
      </div>
    </div>
  );
}
