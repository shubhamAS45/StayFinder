"use strict";

import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    reload,
    getIdToken,
    signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    doc,
    getDoc,
    collection,
    getDocs,
    query,
    where
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// ======================================
// DASHBOARD ELEMENTS
// ======================================

const welcomeTitle = document.getElementById("welcomeTitle");
const studentAvatar = document.getElementById("studentAvatar");
const studentLabel = document.getElementById("studentLabel");

const logoutBtn = document.getElementById("logoutBtn");
const profileBtn = document.getElementById("profileBtn");

const profileModal = document.getElementById("profileModal");
const closeProfile = document.getElementById("closeProfile");

const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const profileMobile = document.getElementById("profileMobile");
const profileCollege = document.getElementById("profileCollege");

// MY ENQUIRIES ELEMENTS

const enquiryEmpty = document.getElementById("enquiryEmpty");
const myEnquiriesList = document.getElementById("myEnquiriesList");
const enquiriesMessage = document.getElementById("enquiriesMessage");

let currentStudentData = null;
let currentUser = null;


// ======================================
// HELPER FUNCTION
// ======================================

function safeText(value) {
    return String(value ?? "");
}


// ======================================
// PROFILE POPUP
// ======================================

profileBtn.addEventListener("click", () => {

    if (!currentStudentData) return;

    profileModal.style.display = "flex";

});

closeProfile.addEventListener("click", () => {

    profileModal.style.display = "none";

});

profileModal.addEventListener("click", (event) => {

    if (event.target === profileModal) {
        profileModal.style.display = "none";
    }

});


// ======================================
// LOGOUT FUNCTION
// ======================================

logoutBtn.addEventListener("click", async () => {

    logoutBtn.disabled = true;
    logoutBtn.textContent = "Logging out...";

    try {

        await signOut(auth);

        window.location.replace("login.html");

    } catch (error) {

        console.error("Logout Error:", error);

        alert("Logout failed. Please try again.");

        logoutBtn.disabled = false;
        logoutBtn.textContent = "Logout";

    }

});


// ======================================
// LOAD STUDENT ENQUIRIES
// ======================================

async function loadMyEnquiries() {

    if (!currentUser || !myEnquiriesList) return;

    enquiriesMessage.textContent = "";
    myEnquiriesList.innerHTML = "";

    enquiryEmpty.style.display = "none";

    try {

        const enquiryQuery = query(
            collection(db, "enquiries"),
            where("studentId", "==", currentUser.uid)
        );

        const snapshot = await getDocs(enquiryQuery);

        const enquiries = snapshot.docs.map((enquiryDoc) => ({
            id: enquiryDoc.id,
            ...enquiryDoc.data()
        }));

        // Latest enquiries first

        enquiries.sort((a, b) => {

            return String(b.createdAt || "")
                .localeCompare(String(a.createdAt || ""));

        });

        if (enquiries.length === 0) {

            enquiryEmpty.style.display = "block";
            return;

        }

        enquiryEmpty.style.display = "none";

        enquiries.forEach((enquiry) => {

            const card = document.createElement("div");
            card.className = "enquiry-card";

            // Listing Type

            const type = document.createElement("p");
            type.className = "enquiry-meta";

            type.textContent =
                enquiry.listingType === "mess"
                    ? "🍽️ Mess Enquiry"
                    : "🏠 Room Enquiry";

            // Listing Name

            const heading = document.createElement("h3");

            heading.textContent =
                safeText(enquiry.listingName || "Listing");

            // Status

            const status = document.createElement("span");

            status.className = "enquiry-status";

            const enquiryStatus =
                enquiry.enquiryStatus || "Pending";

            status.textContent = enquiryStatus;

            if (enquiryStatus === "Responded") {

                status.classList.add("responded");

            }

            // Student Message

            const messageTitle = document.createElement("strong");

            messageTitle.textContent = "Your Message";

            const message = document.createElement("p");

            message.className = "enquiry-message";

            message.textContent =
                safeText(enquiry.message);

            card.append(
                type,
                heading,
                status,
                messageTitle,
                message
            );

            // Owner Reply

            if (enquiry.ownerReply) {

                const replyBox = document.createElement("div");

                replyBox.className = "owner-reply";

                const replyTitle = document.createElement("strong");

                replyTitle.textContent = "Owner Reply";

                const replyText = document.createElement("p");

                replyText.textContent =
                    safeText(enquiry.ownerReply);

                replyText.style.marginTop = "8px";

                replyBox.append(
                    replyTitle,
                    replyText
                );

                card.appendChild(replyBox);

            } else {

                const pendingText = document.createElement("p");

                pendingText.className = "enquiry-meta";

                pendingText.style.marginTop = "12px";

                pendingText.textContent =
                    "Waiting for owner response...";

                card.appendChild(pendingText);

            }

            // Created Date

            if (enquiry.createdAt) {

                const date = document.createElement("p");

                date.className = "enquiry-meta";

                const parsedDate = new Date(enquiry.createdAt);

                if (!Number.isNaN(parsedDate.getTime())) {

                    date.textContent =
                        "Sent on: " +
                        parsedDate.toLocaleDateString("en-IN");

                    card.appendChild(date);

                }

            }

            myEnquiriesList.appendChild(card);

        });

    } catch (error) {

        console.error("Loading Enquiries Error:", error);

        enquiryEmpty.style.display = "none";

        enquiriesMessage.textContent =
            error.code === "permission-denied"
                ? "You don't have permission to view these enquiries."
                : "Unable to load enquiries. Please refresh the page.";

        enquiriesMessage.style.color = "#dc2626";

    }

}


// ======================================
// AUTHENTICATION CHECK
// ======================================

onAuthStateChanged(auth, async (user) => {

    if (!user) {

        window.location.replace("login.html");
        return;

    }

    currentUser = user;

    try {

        await reload(user);
        await getIdToken(user, true);

        if (!user.emailVerified) {

            await signOut(auth);

            window.location.replace("login.html");
            return;

        }

        // GET STUDENT DATA FROM FIRESTORE

        const userRef = doc(db, "users", user.uid);

        const userSnapshot = await getDoc(userRef);

        if (!userSnapshot.exists()) {

            await signOut(auth);

            window.location.replace("login.html");
            return;

        }

        const userData = userSnapshot.data();

        if (userData.accountType !== "student") {

            await signOut(auth);

            window.location.replace("login.html");
            return;

        }

        currentStudentData = userData;

        // DASHBOARD PROFILE

        const studentName = userData.fullName || "Student";

        welcomeTitle.textContent =
            `Welcome, ${studentName}! 👋`;

        studentLabel.textContent = studentName;

        studentAvatar.textContent =
            studentName.charAt(0).toUpperCase();

        // PROFILE POPUP DATA

        profileName.textContent =
            userData.fullName || "Not available";

        profileEmail.textContent =
            userData.email || user.email || "Not available";

        profileMobile.textContent =
            userData.mobile || "Not provided";

        profileCollege.textContent =
            userData.college || "Not provided";

        // LOAD STUDENT ENQUIRIES

        await loadMyEnquiries();

    } catch (error) {

        console.error("Student Dashboard Error:", error);

        alert("Unable to load your dashboard. Please login again.");

        await signOut(auth);

        window.location.replace("login.html");

    }

});