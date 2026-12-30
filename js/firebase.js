import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';
import {
  get,
  getDatabase,
  onValue,
  push,
  ref,
  remove,
  serverTimestamp,
  set,
  update
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCVMrnHy7S6B0fi4g5yforJupRVvSBgPNw',
  authDomain: 'our-web19.firebaseapp.com',
  databaseURL: 'https://our-web19-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'our-web19',
  storageBucket: 'our-web19.firebasestorage.app',
  messagingSenderId: '554379671267',
  appId: '1:554379671267:web:26b9ef61465fc4ff8ff7d6',
  measurementId: 'G-YGH3E3VFR1'
};

const firebaseApp = initializeApp(firebaseConfig);
export const database = getDatabase(firebaseApp);

export { get, onValue, push, ref, remove, serverTimestamp, set, update };
