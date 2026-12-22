import { before, after, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, limit, serverTimestamp } from 'firebase/firestore';

let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-agrismart', firestore: {
    rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')
  }});
});
after(async () => { if (env) await env.cleanup(); });

const farm = () => ({ farmer: 'Test farmer', location: 'Test village', soil_type: 'red', area: 2, crop: 'Ragi', createdAt: serverTimestamp() });
const diary = () => ({ field: 'Plot A', crop: 'Ragi', activity: 'Sowing', date: '2026-12-22', notes: 'Test', plan: true, done: false, completedDate: '', createdAt: serverTimestamp() });

test('private farm reads, writes and queries require verified owner', async () => {
  const own = env.authenticatedContext('farmer-a', { email_verified: true }).firestore();
  const other = env.authenticatedContext('farmer-b', { email_verified: true }).firestore();
  const guest = env.unauthenticatedContext().firestore();
  const unverified = env.authenticatedContext('farmer-a', { email_verified: false }).firestore();
  const path = 'users/farmer-a/farms/a';
  await assertSucceeds(setDoc(doc(own, path), farm()));
  await assertSucceeds(getDoc(doc(own, path)));
  await assertSucceeds(getDocs(query(collection(own, 'users/farmer-a/farms'), limit(250))));
  for (const db of [other, guest, unverified]) {
    await assertFails(getDoc(doc(db, path)));
    await assertFails(getDocs(query(collection(db, 'users/farmer-a/farms'), limit(250))));
    await assertFails(setDoc(doc(db, 'users/farmer-a/farms/new'), farm()));
    await assertFails(deleteDoc(doc(db, path)));
  }
  await assertFails(setDoc(doc(own, 'users/farmer-a/farms/invalid'), { ...farm(), area: -1 }));
  await assertFails(setDoc(doc(own, 'users/farmer-a/farms/extra'), { ...farm(), role: 'admin' }));
  await assertFails(updateDoc(doc(own, path), { farmer: 'changed' }));
  await assertSucceeds(deleteDoc(doc(own, path)));
});

test('only an owner can mark a valid pending task done', async () => {
  const own = env.authenticatedContext('farmer-a', { email_verified: true }).firestore();
  const other = env.authenticatedContext('farmer-b', { email_verified: true }).firestore();
  const entry = doc(own, 'users/farmer-a/diary/task');
  await assertSucceeds(setDoc(entry, diary()));
  await assertFails(setDoc(doc(own, 'users/farmer-a/diary/invalid'), { ...diary(), notes: 'a'.repeat(1001) }));
  await assertFails(updateDoc(doc(other, entry.path), { done: true, completedDate: '2026-12-22' }));
  await assertFails(updateDoc(entry, { done: true, completedDate: 'invalid' }));
  await assertFails(updateDoc(entry, { done: true, completedDate: '2026-12-22', notes: 'changed' }));
  await assertSucceeds(updateDoc(entry, { done: true, completedDate: '2026-12-22' }));
  await assertFails(updateDoc(entry, { done: false, completedDate: '' }));
  await assertFails(getDoc(doc(other, entry.path)));
});
