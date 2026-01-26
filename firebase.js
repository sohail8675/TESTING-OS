// --- FIREBASE.JS (FOR TESTING FOLDER ONLY) ---

// 1. Imports (Ye wahi CDN links hain jo browser mein chalte hain)
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth.js";

// 2. TUMHARI NAYI TESTING KEYS (Testing-OS)
const firebaseConfig = {
  apiKey: "AIzaSyD_2tQ_x2VBx6xUTgN2kmaPgc7KHNgCoIc",
  authDomain: "testing-os-ad271.firebaseapp.com",
  projectId: "testing-os-ad271",
  storageBucket: "testing-os-ad271.firebasestorage.app",
  messagingSenderId: "218768379141",
  appId: "1:218768379141:web:220a7a3df2b534f2707b6c"
};

// 3. Initialize App
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

console.log("🔥 TESTING Database Connected Successfully");

// 4. Export
export { app, db, auth };