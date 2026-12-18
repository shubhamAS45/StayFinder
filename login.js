"use strict";

import { auth, db } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    signOut,
    reload,
    getIdToken,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

/* =====================================
   STAYFINDER - LOGIN SYSTEM
===================================== */

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("loginEmail");
const passwordInput = document.getElementById("loginPassword");
const rememberMe = document.getElementById("rememberMe");
const togglePassword = document.getElementById("togglePassword");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");

/* MESSAGE FUNCTION */

function showMessage(message, type = "info") {
    loginMessage.textContent = message;

    loginMessage.style.color =
        type === "error" ? "#d44d65" :
        type === "success" ? "#16834a" :
        "#7652c8";
}

/* SHOW / HIDE PASSWORD */

togglePassword.addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";

    passwordInput.type = isPassword ? "text" : "password";
    togglePassword.textContent = isPassword ? "Hide" : "Show";
});

/* ERROR MESSAGES */

function getLoginError(error) {
    switch (error.code) {
        case "auth/invalid-email":
            return "Please enter a valid email address.";

        case "auth/invalid-credential":
        case "auth/user-not-found":
        case "auth/wrong-password":
            return "Incorrect email or password.";

        case "auth/user-disabled":
            return "This account has been disabled.";

        case "auth/too-many-requests":
            return "Too many login attempts. Try again later.";

        case "auth/network-request-failed":
            return "Network error. Check your internet connection.";

        default:
            return "Login failed. Please try again.";
    }
}

/* DASHBOARD REDIRECTION */

const dashboards = {
    student: "student-dash.html",
    mess: "mess-dashboard.html",
    room: "room-dashboard.html"
};

/* LOGIN FORM */

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!loginForm.checkValidity()) {
        loginForm.reportValidity();
        return;
    }

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    loginButton.disabled = true;
    loginButton.textContent = "Signing In...";

    showMessage("Checking your account...");

    try {
        await setPersistence(
            auth,
            rememberMe.checked
                ? browserLocalPersistence
                : browserSessionPersistence
        );

        const userCredential = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        const user = userCredential.user;

        await reload(user);
        await getIdToken(user, true);

        if (!user.emailVerified) {
            await signOut(auth);

            showMessage(
                "Please verify your email first.",
                "error"
            );

            return;
        }

        const userRef = doc(db, "users", user.uid);
        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {
            await signOut(auth);

            showMessage(
                "Your account profile was not found.",
                "error"
            );

            return;
        }

        const profile = userSnapshot.data();
        const accountType = profile.accountType;

        if (!Object.prototype.hasOwnProperty.call(
            dashboards,
            accountType
        )) {
            await signOut(auth);

            showMessage(
                "Your account type is invalid.",
                "error"
            );

            return;
        }

        showMessage(
            "Login successful! Redirecting...",
            "success"
        );

        console.log("StayFinder Login Successful");
        console.log("Account Type:", accountType);
        console.log("User ID:", user.uid);

        window.location.replace(dashboards[accountType]);

    } catch (error) {
        console.error("Login Error:", error);

        showMessage(
            getLoginError(error),
            "error"
        );

    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "Login to StayFinder →";
    }
});

/* INITIALIZATION */

console.log("StayFinder Login System Loaded!");