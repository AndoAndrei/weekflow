// useAuth.js
// WeekFlow
// Author: Andrei Ando

import { useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  deleteUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from './config';

function friendly(err) {
  switch (err?.code) {
    case 'auth/invalid-email': return 'That email address looks wrong.';
    case 'auth/missing-password': return 'Enter a password.';
    case 'auth/weak-password': return 'Password needs at least 6 characters.';
    case 'auth/email-already-in-use': return 'That email already has an account. Try Sign in.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Wrong email or password.';
    case 'auth/too-many-requests': return 'Too many tries. Wait a few minutes.';
    case 'auth/network-request-failed': return 'No connection. Try again online.';
    default: return 'Something went wrong. Please try again.';
  }
}

export default function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(
    () => onAuthStateChanged(auth, (u) => { setUser(u); setLoading(false); }),
    []
  );

  const signIn = useCallback(async (email, password) => {
    setBusy(true);
    setError('');
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      // Account must have been activated with a valid invite code
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      if (!snap.exists()) {
        await signOut(auth);
        setError('This account has no valid invite. Sign up again with the code.');
      }
    } catch (e) {
      setError(friendly(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const signUp = useCallback(async (email, password, inviteCode) => {
    setBusy(true);
    setError('');
    let created = null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      created = cred.user;
      // Firestore rules only accept this write when the code matches
      await setDoc(doc(db, 'users', created.uid), { inviteCode: inviteCode.trim() });
    } catch (e) {
      if (created) {
        try { await deleteUser(created); } catch { await signOut(auth).catch(() => {}); }
        setError(e?.code === 'permission-denied' ? 'That invite code is not valid.' : friendly(e));
      } else {
        setError(friendly(e));
      }
    } finally {
      setBusy(false);
    }
  }, []);

  const logOut = useCallback(() => signOut(auth), []);

  return { user, loading, busy, error, setError, signIn, signUp, logOut };
}
