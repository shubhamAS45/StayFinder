"use strict";

import { auth } from "./firebase.js";

import {
    sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";


const forgotForm = document.getElementById("forgotForm");

const forgotEmail = document.getElementById("forgotEmail");

const resetMessage = document.getElementById("resetMessage");

const resetBtn = document.getElementById("resetBtn");


forgotForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = forgotEmail.value.trim();

    if (!email) {
        resetMessage.style.color = "#dc2626";
        resetMessage.textContent = "Please enter your email address.";
        return;
    }

    resetBtn.disabled = true;
    resetBtn.textContent = "Sending...";

    resetMessage.textContent = "";

    try {

        await sendPasswordResetEmail(auth, email);

        resetMessage.style.color = "#16a34a";

        resetMessage.textContent =
            "Password reset link sent! Please check your email inbox and spam folder.";

        forgotForm.reset();

    } catch (error) {

        console.error("Password Reset Error:", error);

        resetMessage.style.color = "#dc2626";

        if (error.code === "auth/invalid-email") {

            resetMessage.textContent =
                "Please enter a valid email address.";

        } else if (
            error.code === "auth/user-not-found" ||
            error.code === "auth/invalid-credential"
        ) {

            resetMessage.textContent =
                "Unable to process this email. Please check your registered email address.";

        } else if (error.code === "auth/too-many-requests") {

            resetMessage.textContent =
                "Too many attempts. Please try again later.";

        } else {

            resetMessage.textContent =
                "Something went wrong. Please try again.";

        }

    } finally {

        resetBtn.disabled = false;
        resetBtn.textContent = "Send Reset Link";

    }

});