import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
const firebaseConfig = {
    apiKey: "AIzaSyBF6Mply5AHCJOxKf3UCCGr8-zhiVRozBs",
    authDomain: "stayfinder-7e733.firebaseapp.com",
    projectId: "stayfinder-7e733",
    storageBucket: "stayfinder-7e733.firebasestorage.app",
    messagingSenderId: "746812618228",
    appId: "1:746812618228:web:24472d0cbb5362288b35a1"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const appInstance = app;
export const db = getFirestore(app);