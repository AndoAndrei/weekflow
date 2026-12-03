// config.js
// WeekFlow
// Author: Andrei Ando
//
// Firebase setup. These values are not secret. Security is enforced by
// the Firestore rules, not by hiding this config.

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAZDfl7uhRhH80qHFQS-vKDGXO1hGtITLk',
  authDomain: 'weekflow-2027.firebaseapp.com',
  projectId: 'weekflow-2027',
  storageBucket: 'weekflow-2027.firebasestorage.app',
  messagingSenderId: '625950928247',
  appId: '1:625950928247:web:3d124615bbab18ca4bc572',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Offline cache: edits made without signal are queued and sent later.
let database;
try {
  database = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
} catch {
  database = getFirestore(app);
}
export const db = database;
