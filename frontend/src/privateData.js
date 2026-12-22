import { collection, addDoc, doc, deleteDoc, onSnapshot, serverTimestamp, updateDoc, query, orderBy, limit } from 'firebase/firestore';
import { db, auth } from './firebase';

function records(user, name) {
  if (!user || auth.currentUser?.uid !== user.uid) throw new Error('Please sign in again.');
  return collection(db, 'users', user.uid, name);
}

export function subscribeRecords(user, name, onChange, onError) {
  return onSnapshot(query(records(user, name), orderBy('createdAt', 'desc'), limit(250)),
    snapshot => onChange(snapshot.docs.map(item => ({ ...item.data(), id: item.id }))), onError);
}

export function createRecord(user, name, values) {
  return addDoc(records(user, name), { ...values, createdAt: serverTimestamp() });
}

export function removeRecord(user, name, id) {
  return deleteDoc(doc(records(user, name), id));
}

export function updateRecord(user, name, id, values) {
  return updateDoc(doc(records(user, name), id), values);
}
