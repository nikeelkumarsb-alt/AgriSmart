import { initializeApp } from 'firebase/app';
import { initializeAuth, browserSessionPersistence, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const configured = Object.values(config).every(Boolean);
const app = configured ? initializeApp(config) : null;

export const auth = app ? initializeAuth(app, { persistence: browserSessionPersistence }) : null;
export const db = app ? getFirestore(app) : null;

if (app && import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === 'true'
    && config.projectId === 'demo-agrismart') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export async function authenticatedFetch(user, url, options = {}) {
  if (!user || auth.currentUser?.uid !== user.uid) throw new Error('Please sign in again.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', 'Bearer ' + await user.getIdToken());
  return fetch(url, { ...options, headers, cache: 'no-store', credentials: 'omit' });
}
