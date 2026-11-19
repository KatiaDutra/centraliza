/* ==========================================================
   CONEXÃO COM O FIREBASE
   O mesmo projeto do Freguês: é isso que une os dois sistemas.
   Esta configuração identifica o projeto e pode ser pública;
   quem protege os dados são as regras (firestore.rules).
   ========================================================== */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBwfTVLcOyv4iCTMlY1vwvCVPJAZFo36IU',
  authDomain: 'fregues-dd1dc.firebaseapp.com',
  projectId: 'fregues-dd1dc',
  storageBucket: 'fregues-dd1dc.firebasestorage.app',
  messagingSenderId: '759760707306',
  appId: '1:759760707306:web:cf20294a447dfecedc0193',
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
