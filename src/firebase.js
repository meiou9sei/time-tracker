import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

// These values identify the Firebase project; they are not secrets. What protects the data is the
// Firestore security rule (a signed-in user can only read/write timetracker/<their uid>/…).
const firebaseConfig = {
  apiKey: 'AIzaSyASL95_lsETb93P9AJb1K--Ryv6W_DHB8o',
  authDomain: 'timetracker-a1208.firebaseapp.com',
  projectId: 'timetracker-a1208',
  storageBucket: 'timetracker-a1208.firebasestorage.app',
  messagingSenderId: '1098824788376',
  appId: '1:1098824788376:web:ec90ffce4d5ab82d8c63ed',
}

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const googleProvider = new GoogleAuthProvider()

// Keep a copy of the cloud data on this device so writes made offline are sent when you reconnect.
let cache
try { cache = persistentLocalCache({ tabManager: persistentMultipleTabManager() }) } catch { cache = memoryLocalCache() }
export const db = initializeFirestore(app, { localCache: cache })
