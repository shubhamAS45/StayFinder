"use strict";

import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    reload,
    signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    doc,
    getDoc,
    collection,
    addDoc,
    updateDoc,
    onSnapshot,
    query,
    orderBy,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const chatName = document.getElementById("chatName");
const chatSubtitle = document.getElementById("chatSubtitle");
const chatAvatar = document.getElementById("chatAvatar");
const listingTag = document.getElementById("listingTag");

const messagesArea = document.getElementById("messagesArea");
const emptyChat = document.getElementById("emptyChat");

const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const chatStatus = document.getElementById("chatStatus");
const backBtn = document.getElementById("backBtn");

const params = new URLSearchParams(window.location.search);
const conversationId = params.get("conversationId");

let currentUser = null;
let conversationData = null;
let unsubscribeMessages = null;
let sending = false;

// BACK BUTTON
backBtn.addEventListener("click", () => {
    window.history.back();
});

// TIME FORMAT
function formatTime(timestamp) {
    if (!timestamp || typeof timestamp.toDate !== "function") {
        return "";
    }

    return timestamp.toDate().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}

// DATE FORMAT
function formatDate(timestamp) {
    if (!timestamp || typeof timestamp.toDate !== "function") {
        return "Today";
    }

    return timestamp.toDate().toLocaleDateString([], {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

// SHOW MESSAGE
function showStatus(message, isError = false) {
    chatStatus.textContent = message;
    chatStatus.style.color = isError ? "#dc3545" : "#8a8197";
}

// LOAD CONVERSATION
async function loadConversation() {

    if (!conversationId) {
        showStatus("Chat conversation ID is missing.", true);
        messageInput.disabled = true;
        sendBtn.disabled = true;
        return;
    }

    try {

        const conversationRef = doc(
            db,
            "conversations",
            conversationId
        );

        const conversationSnap = await getDoc(conversationRef);

        if (!conversationSnap.exists()) {
            showStatus("Conversation not found.", true);
            messageInput.disabled = true;
            sendBtn.disabled = true;
            return;
        }

        conversationData = conversationSnap.data();

        const participants = conversationData.participants || [];

        if (!participants.includes(currentUser.uid)) {
            showStatus("You are not allowed to access this chat.", true);
            messageInput.disabled = true;
            sendBtn.disabled = true;
            return;
        }

        const isStudent =
            conversationData.studentId === currentUser.uid;

        const otherName = isStudent
            ? conversationData.ownerName
            : conversationData.studentName;

        chatName.textContent = otherName || "StayFinder User";

        chatAvatar.textContent =
            (otherName || "S").charAt(0).toUpperCase();

        chatSubtitle.textContent = "StayFinder Chat";

        listingTag.textContent =
            conversationData.listingName || "Mess / Room";

        messageInput.disabled = false;
        sendBtn.disabled = false;

        showStatus("Connected");

        loadMessages();

    } catch (error) {

        console.error("Conversation error:", error);

        showStatus(
            error.code === "permission-denied"
                ? "Permission denied. Check Firestore Rules."
                : "Unable to load conversation.",
            true
        );
    }
}

// LOAD REAL-TIME MESSAGES
function loadMessages() {

    if (unsubscribeMessages) {
        unsubscribeMessages();
    }

    const messagesRef = collection(
        db,
        "conversations",
        conversationId,
        "messages"
    );

    const messagesQuery = query(
        messagesRef,
        orderBy("createdAt", "asc")
    );

    unsubscribeMessages = onSnapshot(
        messagesQuery,

        (snapshot) => {

            messagesArea.innerHTML = "";

            if (snapshot.empty) {
                emptyChat.style.display = "block";
                messagesArea.appendChild(emptyChat);
                return;
            }

            emptyChat.style.display = "none";

            snapshot.forEach((messageDoc) => {

                const message = messageDoc.data();

                const messageBox = document.createElement("div");

                const isSent =
                    message.senderId === currentUser.uid;

                messageBox.className =
                    "message " + (isSent ? "sent" : "received");

                const text = document.createElement("div");
                text.textContent = message.text || "";

                const time = document.createElement("span");
                time.className = "message-time";
                time.textContent = formatTime(message.createdAt);

                messageBox.appendChild(text);
                messageBox.appendChild(time);

                messagesArea.appendChild(messageBox);
            });

            messagesArea.scrollTop = messagesArea.scrollHeight;
        },

        (error) => {
            console.error("Message listener error:", error);
            showStatus("Unable to load messages.", true);
        }
    );
}

// SEND MESSAGE
messageForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (!currentUser || !conversationData || sending) {
        return;
    }

    const text = messageInput.value.trim();

    if (!text) return;

    if (text.length > 2000) {
        showStatus("Message cannot exceed 2000 characters.", true);
        return;
    }

    sending = true;
    sendBtn.disabled = true;

    try {

        const conversationRef = doc(
            db,
            "conversations",
            conversationId
        );

        const messagesRef = collection(
            conversationRef,
            "messages"
        );

        // SAVE MESSAGE
        await addDoc(messagesRef, {
            senderId: currentUser.uid,
            text: text,
            createdAt: serverTimestamp()
        });

        // UPDATE LAST MESSAGE
        await updateDoc(conversationRef, {
            lastMessage: text,
            lastMessageAt: serverTimestamp(),
            lastSenderId: currentUser.uid
        });

        messageInput.value = "";
        showStatus("Message sent");

    } catch (error) {

        console.error("Send message error:", error);

        showStatus(
            error.code === "permission-denied"
                ? "Message permission denied. Check Firestore Rules."
                : "Message could not be sent. Try again.",
            true
        );

    } finally {

        sending = false;
        sendBtn.disabled = false;
    }
});

// AUTH CHECK
onAuthStateChanged(auth, async (user) => {

    if (!user) {
        window.location.href = "login.html";
        return;
    }

    try {

        await reload(user);

        if (!user.emailVerified) {
            await signOut(auth);
            window.location.href = "login.html";
            return;
        }

        currentUser = user;

        await loadConversation();

    } catch (error) {

        console.error("Authentication error:", error);
        showStatus("Unable to verify your account.", true);
    }
});

// CLEANUP
window.addEventListener("pagehide", () => {
    if (unsubscribeMessages) {
        unsubscribeMessages();
    }
});