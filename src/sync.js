// The real Firebase bindings for utils/syncCore.js (which holds the logic and is tested without Firebase).
import {
  EmailAuthProvider, createUserWithEmailAndPassword, linkWithCredential, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut,
} from 'firebase/auth'
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { auth, db, googleProvider } from './firebase.js'
import { createSync } from './utils/syncCore.js'

export const makeSync = handlers => createSync(handlers, { db, collection, doc, onSnapshot, setDoc, deleteDoc })
export const watchAuth = cb => onAuthStateChanged(auth, cb)
export const signInGoogle = () => signInWithPopup(auth, googleProvider)
export const signOutUser = () => signOut(auth)

export const signInEmail = (email, password) => signInWithEmailAndPassword(auth, email, password)
export const signUpEmail = (email, password) => createUserWithEmailAndPassword(auth, email, password)
export const resetPassword = email => sendPasswordResetEmail(auth, email)
// For someone already signed in (e.g. with Google): add an email + password to the SAME account, so the same data is reachable both ways.
export const linkEmail = (email, password) => linkWithCredential(auth.currentUser, EmailAuthProvider.credential(email, password))
export const providerIds = () => (auth.currentUser?.providerData || []).map(p => p.providerId)
