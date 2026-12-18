"use strict";

import { auth, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    sendEmailVerification,
    signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    doc,
    setDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";


/* =====================================
   STAYFINDER - REGISTRATION SYSTEM
   EMAIL VERIFICATION + FIRESTORE
===================================== */


const registerForm = document.getElementById("registerForm");

const accountCards = document.querySelectorAll(
    'input[name="accountType"]'
);

const studentFields = document.getElementById("studentFields");
const ownerFields = document.getElementById("ownerFields");

const fullName = document.getElementById("fullName");
const mobile = document.getElementById("mobile");
const email = document.getElementById("email");

const college = document.getElementById("college");
const businessName = document.getElementById("businessName");
const city = document.getElementById("city");

const password = document.getElementById("newPassword");
const confirmPassword = document.getElementById("confirmPassword");

const registerMessage = document.getElementById("registerMessage");
const createButton = registerForm.querySelector(
    'button[type="submit"]'
);


/* =====================================
   MESSAGE FUNCTION
===================================== */

function showMessage(message, type = "info") {

    registerMessage.textContent = message;

    registerMessage.style.color =
        type === "error" ? "#d44d65" :
        type === "success" ? "#16834a" :
        "#7652c8";

}


/* =====================================
   ACCOUNT TYPE
===================================== */

function updateAccountFields() {

    const selected = document.querySelector(
        'input[name="accountType"]:checked'
    );

    const type = selected ? selected.value : "";

    studentFields.hidden = type !== "student";

    ownerFields.hidden =
        type !== "mess" && type !== "room";

    college.required = type === "student";

    businessName.required =
        type === "mess" || type === "room";

    city.required =
        type === "mess" || type === "room";

}

accountCards.forEach(card => {
    card.addEventListener("change", updateAccountFields);
});


/* =====================================
   MOBILE NUMBER VALIDATION
===================================== */

mobile.addEventListener("input", () => {

    mobile.value = mobile.value
        .replace(/\D/g, "")
        .slice(0, 10);

});


/* =====================================
   PASSWORD VALIDATION
===================================== */

function validatePasswords() {

    if (password.value.length < 8) {
        showMessage(
            "Password must contain at least 8 characters.",
            "error"
        );

        return false;
    }

    if (password.value !== confirmPassword.value) {
        showMessage(
            "Passwords do not match.",
            "error"
        );

        return false;
    }

    return true;

}

confirmPassword.addEventListener("input", () => {

    confirmPassword.setCustomValidity(
        password.value !== confirmPassword.value
            ? "Passwords do not match."
            : ""
    );

});

password.addEventListener("input", () => {

    confirmPassword.setCustomValidity("");

});


/* =====================================
   FIREBASE ERROR MESSAGES
===================================== */

function getErrorMessage(error) {

    switch (error.code) {

        case "auth/email-already-in-use":
            return "This email is already registered. Please login.";

        case "auth/invalid-email":
            return "Please enter a valid email address.";

        case "auth/weak-password":
            return "Please choose a stronger password.";

        case "auth/network-request-failed":
            return "Network error. Please check your internet.";

        case "auth/too-many-requests":
            return "Too many attempts. Please try again later.";

        case "permission-denied":
        case "firestore/permission-denied":
            return "Profile could not be saved. Please check Firestore rules.";

        default:
            return error.message || "Registration failed. Please try again.";

    }

}


/* =====================================
   CREATE ACCOUNT
===================================== */

registerForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (!registerForm.checkValidity()) {
        registerForm.reportValidity();
        return;
    }

    if (!validatePasswords()) {
        return;
    }

    const selectedAccount = document.querySelector(
        'input[name="accountType"]:checked'
    );

    if (!selectedAccount) {
        showMessage("Please select an account type.", "error");
        return;
    }

    const mobileNumber = mobile.value.trim();

    if (mobileNumber && !/^[6-9]\d{9}$/.test(mobileNumber)) {
        showMessage(
            "Please enter a valid 10-digit Indian mobile number.",
            "error"
        );
        return;
    }

    const accountType = selectedAccount.value;

    const userEmail = email.value.trim().toLowerCase();

    const userName = fullName.value.trim();

    const userProfile = {

        fullName: userName,

        email: userEmail,

        mobile: mobileNumber,

        accountType: accountType,

        college:
            accountType === "student"
                ? college.value.trim()
                : "",

        businessName:
            accountType === "mess" || accountType === "room"
                ? businessName.value.trim()
                : "",

        city:
            accountType === "mess" || accountType === "room"
                ? city.value.trim()
                : "",

        createdAt: new Date().toISOString()

    };


    createButton.disabled = true;
    createButton.textContent = "Creating Account...";

    showMessage("Creating your StayFinder account...");

    let createdUser = null;

    try {

        /* CREATE FIREBASE AUTH ACCOUNT */

        const userCredential =
            await createUserWithEmailAndPassword(
                auth,
                userEmail,
                password.value
            );

        createdUser = userCredential.user;


        /* SAVE USER PROFILE IN FIRESTORE */

        await setDoc(
            doc(db, "users", createdUser.uid),
            userProfile
        );


        /* SEND EMAIL VERIFICATION */

        await sendEmailVerification(createdUser);


        /* SIGN OUT UNTIL EMAIL IS VERIFIED */

        await signOut(auth);


        showMessage(
            "Account created successfully! Please check your email and click the verification link before logging in.",
            "success"
        );

        registerForm.reset();

        updateAccountFields();

    }

    catch (error) {

        console.error("Registration Error:", error);

        if (createdUser) {

            try {
                await signOut(auth);
            } catch (signOutError) {
                console.error("Sign out error:", signOutError);
            }

            showMessage(
                "Your account may already have been created, but an additional step failed: " +
                getErrorMessage(error) +
                " Please contact support or try the verification flow again.",
                "error"
            );

        } else {

            showMessage(
                getErrorMessage(error),
                "error"
            );

        }

    }

    finally {

        createButton.disabled = false;
        createButton.textContent = "Create My Account →";

    }

});


/* =====================================
   INITIALIZATION
===================================== */

updateAccountFields();

console.log("StayFinder Registration System Loaded!");