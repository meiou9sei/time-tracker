// The real Firebase bindings for utils/syncCore.js (which holds the logic and is tested without Firebase).
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { auth, db, googleProvider } from './firebase.js'
import { createSync } from './utils/syncCore.js'

export const makeSync = handlers => createSync(handlers, { db, collection, doc, onSnapshot, setDoc, deleteDoc })
export const watchAuth = cb => onAuthStateChanged(auth, cb)
export const signInGoogle = () => signInWithPopup(auth, googleProvider)
export const signOutUser = () => signOut(auth)
