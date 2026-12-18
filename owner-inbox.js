"use strict";

import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    reload,
    signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    collection,
    query,
    where,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// ELEMENTS
const inboxList = document.getElementById("inboxList");
const inboxStatus = document.getElementById("inboxStatus");
const chatCount = document.getElementById("chatCount");
const emptyState = document.getElementById("emptyState");
const backBtn = document.getElementById("backBtn");

let unsubscribeChats = null;

// FORMAT DATE
function formatDate(timestamp) {

    if (!timestamp) return "";

    const date = timestamp.toDate
        ? timestamp.toDate()
        : new Date(timestamp);

    if (isNaN(date.getTime())) return "";

    const today = new Date();

    const isToday =
        date.toDateString() === today.toDateString();

    if (isToday) {
        return date.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short"
    });
}

// CREATE CHAT CARD
function createChatCard(chat) {

    const card = document.createElement("div");
    card.className = "chat-card";

    const avatar = document.createElement("div");
    avatar.className = "avatar";

    const studentName = chat.studentName || "Student";

    avatar.textContent =
        studentName.trim().charAt(0).toUpperCase() || "S";

    const details = document.createElement("div");
    details.className = "chat-details";

    const name = document.createElement("h3");
    name.textContent = studentName;

    const listing = document.createElement("p");
    listing.className = "listing-name";

    listing.textContent =
        `${chat.listingType === "room" ? "🏠 Room" : "🍱 Mess"}: ${chat.listingName || "Listing"}`;

    const lastMessage = document.createElement("p");
    lastMessage.className = "last-message";

    lastMessage.textContent =
        chat.lastMessage || "Start a conversation";

    const arrow = document.createElement("div");
    arrow.className = "chat-arrow";
    arrow.textContent = "›";

    const time = document.createElement("p");
    time.className = "last-message";
    time.style.marginTop = "5px";
    time.textContent = formatDate(chat.lastMessageAt);

    details.append(name, listing, lastMessage, time);

    card.append(avatar, details, arrow);

    card.addEventListener("click", () => {

        window.location.href =
            "chat.html?conversationId=" +
            encodeURIComponent(chat.id);

    });

    return card;
}

// LOAD OWNER CONVERSATIONS
function loadOwnerChats(user) {

    if (unsubscribeChats) {
        unsubscribeChats();
        unsubscribeChats = null;
    }

    inboxStatus.textContent = "Loading conversations...";

    const conversationsRef = collection(db, "conversations");

    const chatsQuery = query(
        conversationsRef,
        where("ownerId", "==", user.uid),
        where("participants", "array-contains", user.uid)
    );

    unsubscribeChats = onSnapshot(
        chatsQuery,

        (snapshot) => {

            inboxList.innerHTML = "";

            const chats = snapshot.docs.map((document) => ({
                id: document.id,
                ...document.data()
            }));

            // SORT LATEST CHAT FIRST
            chats.sort((a, b) => {

                const dateA = a.lastMessageAt?.toMillis
                    ? a.lastMessageAt.toMillis()
                    : 0;

                const dateB = b.lastMessageAt?.toMillis
                    ? b.lastMessageAt.toMillis()
                    : 0;

                return dateB - dateA;
            });

            chatCount.textContent =
                `${chats.length} ${chats.length === 1 ? "Chat" : "Chats"}`;

            inboxStatus.textContent = "";

            emptyState.hidden = chats.length !== 0;

            chats.forEach((chat) => {
                inboxList.appendChild(createChatCard(chat));
            });

        },

        (error) => {

            console.error("Inbox Error:", error);

            inboxStatus.textContent =
                error.code === "permission-denied"
                    ? "You do not have permission to view these conversations."
                    : "Unable to load chats. Please try again.";

            emptyState.hidden = true;
        }
    );
}

// AUTHENTICATION
onAuthStateChanged(auth, async (user) => {

    if (!user) {

        window.location.href = "login.html";
        return;
    }

    try {

        await reload(user);

        if (!user.emailVerified) {

            inboxStatus.textContent =
                "Please verify your email before continuing.";

            return;
        }

        const { doc, getDoc } =
            await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js");

        const profileSnapshot = await getDoc(
            doc(db, "users", user.uid)
        );

        if (!profileSnapshot.exists()) {

            inboxStatus.textContent =
                "Account profile not found.";

            return;
        }

        const profile = profileSnapshot.data();

        if (
            profile.accountType !== "mess" &&
            profile.accountType !== "room"
        ) {

            inboxStatus.textContent =
                "Only Mess Owners and Room Owners can access this inbox.";

            return;
        }

        // SET BACK BUTTON
        backBtn.href =
            profile.accountType === "mess"
                ? "mess-dashboard.html"
                : "room-dashboard.html";

        // START REAL-TIME INBOX
        loadOwnerChats(user);

    } catch (error) {

        console.error("Authentication Error:", error);

        inboxStatus.textContent =
            "Unable to verify your account. Please login again.";
    }

});

// CLEANUP WHEN PAGE IS CLOSED
window.addEventListener("pagehide", () => {

    if (unsubscribeChats) {
        unsubscribeChats();
        unsubscribeChats = null;
    }

});