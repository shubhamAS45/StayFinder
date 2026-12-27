"use strict";

import { auth, db } from "./firebase.js";
import { logActivity } from "./activity-log.js";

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
    getDoc,
    setDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

/* STAYFINDER LOGIN SYSTEM */

const ADMIN_EMAIL = "shubhampathade45@gmail.com";

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("loginEmail");
const passwordInput = document.getElementById("loginPassword");
const rememberMe = document.getElementById("rememberMe");
const togglePassword = document.getElementById("togglePassword");
const loginButton = document.getElementById("loginButton");
const adminLoginButton = document.getElementById("adminLoginButton");
const loginMessage = document.getElementById("loginMessage");

let adminLoginMode = false;

function showMessage(message, type = "info") {
    loginMessage.textContent = message;
    loginMessage.style.color = type === "error" ? "#d44d65" :
        type === "success" ? "#16834a" : "#7652c8";
}

togglePassword.addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";
    passwordInput.type = isPassword ? "text" : "password";
    togglePassword.textContent = isPassword ? "Hide" : "Show";
});

adminLoginButton.addEventListener("click", () => {
    adminLoginMode = !adminLoginMode;

    if (adminLoginMode) {
        adminLoginButton.textContent = "Admin Login Mode Active ✓";
        adminLoginButton.style.background = "#f1ebff";
        showMessage("Admin access selected. Sign in using the authorized Admin email.");
        emailInput.focus();
    } else {
        adminLoginButton.textContent = "Login as Admin ↗";
        adminLoginButton.style.background = "#fff";
        showMessage("Standard account login selected.");
    }
});

function getLoginError(error) {
    switch (error.code) {
        case "auth/invalid-email": return "Please enter a valid email address.";
        case "auth/invalid-credential":
        case "auth/user-not-found":
        case "auth/wrong-password": return "Incorrect email or password.";
        case "auth/user-disabled": return "This account has been disabled.";
        case "auth/too-many-requests": return "Too many login attempts. Try again later.";
        case "auth/network-request-failed": return "Network error. Check your internet connection.";
        default: return "Login failed. Please try again.";
    }
}

const dashboards = {
    student: "student-dash.html",
    owner: "owner-dashboard.html",
    mess: "owner-dashboard.html",
    room: "owner-dashboard.html"
};

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!loginForm.checkValidity()) {
        loginForm.reportValidity();
        return;
    }

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (adminLoginMode && email !== ADMIN_EMAIL) {
        showMessage("This email is not authorized for Admin access.", "error");
        return;
    }

    if (!adminLoginMode && email === ADMIN_EMAIL) {
        showMessage("Please use the Login as Admin option for this account.", "error");
        return;
    }

    loginButton.disabled = true;
    adminLoginButton.disabled = true;
    loginButton.textContent = "Signing In...";
    showMessage(adminLoginMode ? "Verifying Admin account..." : "Checking your account...");

    try {
        await setPersistence(auth, rememberMe.checked ? browserLocalPersistence : browserSessionPersistence);

        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        await reload(user);
        await getIdToken(user, true);

        if (!user.emailVerified) {
            await signOut(auth);
            showMessage("Please verify your email first.", "error");
            return;
        }

        if (adminLoginMode) {
            if (user.email.toLowerCase() !== ADMIN_EMAIL) {
                await signOut(auth);
                showMessage("Admin access denied.", "error");
                return;
            }

            showMessage("Admin login successful! Redirecting...", "success");
            window.location.replace("index.html");
            return;
        }

        const userSnapshot = await getDoc(doc(db, "users", user.uid));

        if (!userSnapshot.exists()) {
            await signOut(auth);
            showMessage("Your account profile was not found.", "error");
            return;
        }

        const profileData = userSnapshot.data();
        if (profileData.accountStatus === "Suspended") {
            await signOut(auth);
            showMessage("This account is temporarily suspended. Please contact StayFinder support.", "error");
            return;
        }

        const accountType = profileData.accountType;
        if (!Object.prototype.hasOwnProperty.call(dashboards, accountType)) {
            await signOut(auth);
            showMessage("Your account type is invalid.", "error");
            return;
        }

        // Sync a limited public profile only after Firebase confirms the email is verified.
        await setDoc(doc(db, "publicProfiles", user.uid), {
            fullName: profileData.fullName || user.displayName || "StayFinder Member",
            accountType,
            city: profileData.city || "",
            college: profileData.college || "",
            businessName: profileData.businessName || "",
            createdAt: profileData.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
        }, { merge: true });

        await logActivity("login", "users", user.uid, `Signed in as ${accountType}`);
        showMessage("Login successful! Redirecting...", "success");
        window.location.replace("index.html");

    } catch (error) {
        console.error("Login Error:", error);
        showMessage(getLoginError(error), "error");
    } finally {
        loginButton.disabled = false;
        adminLoginButton.disabled = false;
        loginButton.textContent = "Login to StayFinder →";
    }
});

console.log("StayFinder Login System Loaded!");
