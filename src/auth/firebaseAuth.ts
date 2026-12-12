import {
  createUserWithEmailAndPassword, deleteUser, onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import { deleteDoc, doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import type { AppUser, Invite } from '../model';
import type { AuthDeps } from './auth';

export const firebaseAuthDeps: AuthDeps = {
  createAuthUser: async (email, password) => (await createUserWithEmailAndPassword(auth, email, password)).user.uid,
  getInvite: async (emailLower) => {
    const s = await getDoc(doc(db, 'invites', emailLower));
    return s.exists() ? (s.data() as Invite) : null;
  },
  deleteAuthUser: async () => { if (auth.currentUser) await deleteUser(auth.currentUser); },
  saveUser: async (u) => { await setDoc(doc(db, 'users', u.uid), u); },
  deleteInvite: async (emailLower) => { await deleteDoc(doc(db, 'invites', emailLower)); },
  sendPasswordReset: (email) => sendPasswordResetEmail(auth, email),
};

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth, email.trim(), password);
export const logOut = () => signOut(auth);

export type AuthState =
  | { status: 'loading' } | { status: 'out' } | { status: 'no-profile'; email: string } | { status: 'in'; user: AppUser };

/** Follows sign-in and the users/{uid} profile, so the app updates the moment an accepted invite creates the profile. */
export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  useEffect(() => {
    let unsubProfile: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(auth, (fu) => {
      unsubProfile?.();
      if (!fu) { setState({ status: 'out' }); return; }
      unsubProfile = onSnapshot(doc(db, 'users', fu.uid),
        (s) => setState(s.exists() ? { status: 'in', user: s.data() as AppUser } : { status: 'no-profile', email: fu.email ?? '' }),
        () => setState({ status: 'no-profile', email: fu.email ?? '' }));
    });
    return () => { unsubProfile?.(); unsubAuth(); };
  }, []);
  return state;
}
