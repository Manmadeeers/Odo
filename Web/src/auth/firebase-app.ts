import { getApp, getApps, initializeApp } from 'firebase/app'

// Firebase web configuration contains public client identifiers, not Admin
// credentials. Authorization is enforced by Firebase Authentication and Odo.
const firebaseConfig = {
  apiKey: 'AIzaSyC0nzRVIqViymxmRG9G6HcqcXuetJvTrso',
  authDomain: 'odo-13cef.firebaseapp.com',
  projectId: 'odo-13cef',
  storageBucket: 'odo-13cef.firebasestorage.app',
  messagingSenderId: '481013278124',
  appId: '1:481013278124:web:c72bd70bb682db386a8609',
}

export const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
