import { initializeApp } from 'firebase/app';
import { initializeAuth, browserSessionPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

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

export async function authenticatedFetch(user, url, options = {}) {
  if (!user || auth.currentUser?.uid !== user.uid) throw new Error('Please sign in again.');
  const headers = new Headers(options.headers);
  headers.set('Authorization', 'Bearer ' + await user.getIdToken());
  return fetch(url, { ...options, headers, cache: 'no-store', credentials: 'omit' });
}
