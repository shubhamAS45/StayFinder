"use strict";

import { auth, db } from "./firebase.js";
import { uploadStayFinderImages } from "./cloudinary-upload.js";
import { logActivity } from "./activity-log.js";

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
    getDocs,
    query,
    where,
    deleteDoc,
    updateDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// ELEMENTS
const roomListingForm = document.getElementById("roomListingForm");

const listingMessage = document.getElementById("listingMessage");
const roomListingsContainer = document.getElementById("roomListings");
const emptyListings = document.getElementById("emptyListings");

const welcomeTitle = document.getElementById("welcomeTitle");
const profileBtn = document.getElementById("profileBtn");
const logoutBtn = document.getElementById("logoutBtn");

const totalListings = document.getElementById("totalListings");
const totalEnquiries = document.getElementById("totalEnquiries");
const listingStatus = document.getElementById("listingStatus");

// ENQUIRY ELEMENTS
const enquiryEmpty = document.getElementById("enquiryEmpty");
const enquiriesList = document.getElementById("enquiriesList");
const enquiriesMessage = document.getElementById("enquiriesMessage");

let currentUser = null;
let currentProfile = null;

// GENERAL MESSAGE
function showMessage(message, type = "success") {
    listingMessage.textContent = message;
    listingMessage.style.color =
        type === "success" ? "#16a34a" : "#dc2626";
}

function showEnquiryMessage(message, type = "success") {
    if (!enquiriesMessage) return;

    enquiriesMessage.textContent = message;
    enquiriesMessage.style.color =
        type === "success" ? "#16a34a" : "#dc2626";
}

function escapeText(value) {
    return String(value ?? "");
}

// ======================================
// LOAD ROOM LISTINGS
// ======================================

async function loadRoomListings() {
    if (!currentUser) return;

    try {
        const q = query(
            collection(db, "roomListings"),
            where("ownerId", "==", currentUser.uid)
        );

        const snapshot = await getDocs(q);

        roomListingsContainer.innerHTML = "";

        totalListings.textContent = snapshot.size;

        listingStatus.textContent =
            snapshot.empty ? "No Listings" : "Active";

        emptyListings.style.display =
            snapshot.empty ? "block" : "none";

        snapshot.forEach((listingDoc) => {
            const room = listingDoc.data();

            const card = document.createElement("div");
            card.className = "listing-card";

            const heading = document.createElement("h3");
            heading.textContent = escapeText(room.roomName);

            const details = document.createElement("p");
            details.textContent =
                `${escapeText(room.roomType)} | ${escapeText(room.area)}, ${escapeText(room.city)}`;

            const rent = document.createElement("p");
            rent.textContent =
                `Monthly Rent: ₹${escapeText(room.monthlyRent)}`;

            const capacity = document.createElement("p");
            capacity.textContent =
                `Capacity: ${escapeText(room.capacity)}`;

            const facilities = document.createElement("p");
            facilities.textContent =
                `Facilities: ${escapeText(room.facilities)}`;

            const status = document.createElement("p");
            status.textContent =
                `Status: ${escapeText(room.status)}`;

            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.textContent = "Edit Listing";
            editBtn.style.marginRight = "8px";
            editBtn.addEventListener("click", async () => {
                const fields = [
                    ["roomName", "Property name", room.roomName],
                    ["roomType", "Room type", room.roomType],
                    ["city", "City", room.city],
                    ["area", "Area", room.area],
                    ["monthlyRent", "Monthly rent (₹)", room.monthlyRent],
                    ["capacity", "Total capacity", room.capacity],
                    ["accommodationFor", "Accommodation for (any / male / female)", room.accommodationFor],
                    ["facilities", "Facilities", room.facilities],
                    ["contact", "Contact number", room.contact],
                    ["address", "Full address", room.address],
                    ["description", "Description", room.description]
                ];
                const updated = {};
                for (const [key, label, current] of fields) {
                    const value = prompt(`Update ${label}:`, String(current ?? ""));
                    if (value === null) return;
                    updated[key] = ["monthlyRent", "capacity"].includes(key)
                        ? (value.trim() === "" ? null : Number(value))
                        : value.trim();
                }
                if (!updated.roomName || !updated.city || !updated.area ||
                    !updated.contact || !updated.address ||
                    !Number.isFinite(updated.monthlyRent) || updated.monthlyRent <= 0 ||
                    (updated.capacity !== null && (!Number.isFinite(updated.capacity) || updated.capacity < 1))) {
                    alert("Please enter valid required details.");
                    return;
                }
                if (!/^[6-9][0-9]{9}$/.test(updated.contact)) {
                    alert("Enter a valid 10-digit Indian mobile number.");
                    return;
                }
                if (updated.capacity === null) delete updated.capacity;
                try {
                    await updateDoc(doc(db, "roomListings", listingDoc.id), updated);
                    showMessage("Room listing updated successfully!");
                    await loadRoomListings();
                } catch (error) {
                    console.error("Edit room error:", error);
                    showMessage(
                        error.code === "permission-denied"
                            ? "Permission denied. Check Firestore rules."
                            : "Unable to update room listing.",
                        "error"
                    );
                }
            });

            const deleteBtn = document.createElement("button");
            deleteBtn.textContent = "Delete Listing";

            deleteBtn.addEventListener("click", async () => {
                const confirmed = confirm(
                    "Are you sure you want to delete this listing?"
                );

                if (!confirmed) return;

                try {
                    await deleteDoc(
                        doc(db, "roomListings", listingDoc.id)
                    );

                    showMessage("Room listing deleted successfully!");
                    await loadRoomListings();

                } catch (error) {
                    console.error(error);
                    showMessage("Unable to delete listing.", "error");
                }
            });

            card.append(
                heading,
                details,
                rent,
                capacity,
                facilities,
                status,
                editBtn,
                deleteBtn
            );

            roomListingsContainer.appendChild(card);
        });

    } catch (error) {
        console.error("Loading listings error:", error);
        showMessage("Unable to load room listings.", "error");
    }
}

// ======================================
// LOAD ROOM ENQUIRIES
// ======================================

async function loadEnquiries() {
    if (!currentUser || !enquiriesList) return;

    try {
        const q = query(
            collection(db, "enquiries"),
            where("ownerId", "==", currentUser.uid)
        );

        const snapshot = await getDocs(q);

        // Only show room enquiries
        const roomEnquiries = snapshot.docs
            .map((enquiryDoc) => ({
                id: enquiryDoc.id,
                ...enquiryDoc.data()
            }))
            .filter((enquiry) => enquiry.listingType === "room");

        totalEnquiries.textContent = roomEnquiries.length;

        enquiriesList.innerHTML = "";

        if (roomEnquiries.length === 0) {
            enquiryEmpty.style.display = "block";
            return;
        }

        enquiryEmpty.style.display = "none";

        roomEnquiries.sort((a, b) => {
            return String(b.createdAt || "")
                .localeCompare(String(a.createdAt || ""));
        });

        roomEnquiries.forEach((enquiry) => {
            const card = document.createElement("div");
            card.className = "enquiry-card";

            const top = document.createElement("div");
            top.className = "enquiry-top";

            const studentName = document.createElement("h3");
            studentName.textContent =
                escapeText(enquiry.studentName || "Student");

            const status = document.createElement("span");
            status.className = "enquiry-status";
            status.textContent =
                escapeText(enquiry.enquiryStatus || "Pending");

            top.append(studentName, status);

            const studentEmail = document.createElement("p");
            studentEmail.className = "enquiry-meta";
            studentEmail.textContent =
                `Email: ${escapeText(enquiry.studentEmail)}`;

            const listingName = document.createElement("p");
            listingName.className = "enquiry-meta";
            listingName.textContent =
                `Room: ${escapeText(enquiry.listingName)}`;

            const messageTitle = document.createElement("strong");
            messageTitle.textContent = "Student Message";

            const message = document.createElement("p");
            message.className = "enquiry-message";
            message.textContent = escapeText(enquiry.message);

            card.append(
                top,
                studentEmail,
                listingName,
                messageTitle,
                message
            );

            // Show previous owner reply
            if (enquiry.ownerReply) {
                const replyBox = document.createElement("div");
                replyBox.className = "enquiry-reply";

                const replyTitle = document.createElement("strong");
                replyTitle.textContent = "Your Reply";

                const replyText = document.createElement("p");
                replyText.textContent = escapeText(enquiry.ownerReply);

                replyBox.append(replyTitle, replyText);
                card.appendChild(replyBox);
            }

            // OWNER REPLY FORM
            const replyForm = document.createElement("form");
            replyForm.className = "owner-reply-box";

            const replyLabel = document.createElement("label");
            replyLabel.textContent = "Reply to Student";

            const replyTextarea = document.createElement("textarea");
            replyTextarea.placeholder = "Write your reply here...";
            replyTextarea.maxLength = 1000;
            replyTextarea.required = true;
            replyTextarea.value = enquiry.ownerReply || "";

            const replyButton = document.createElement("button");
            replyButton.type = "submit";
            replyButton.className = "reply-btn";
            replyButton.textContent =
                enquiry.ownerReply ? "Update Reply" : "Send Reply";

            replyForm.append(
                replyLabel,
                replyTextarea,
                replyButton
            );

            replyForm.addEventListener("submit", async (event) => {
                event.preventDefault();

                const reply = replyTextarea.value.trim();

                if (!reply) {
                    showEnquiryMessage(
                        "Please enter your reply.",
                        "error"
                    );
                    return;
                }

                if (reply.length > 1000) {
                    showEnquiryMessage(
                        "Reply must be within 1000 characters.",
                        "error"
                    );
                    return;
                }

                replyButton.disabled = true;
                replyButton.textContent = "Sending...";

                try {
                    await updateDoc(
                        doc(db, "enquiries", enquiry.id),
                        {
                            ownerReply: reply,
                            replyAt: new Date().toISOString(),
                            enquiryStatus: "Responded"
                        }
                    );

                    await loadEnquiries();

                    showEnquiryMessage(
                        "Reply sent successfully!"
                    );

                } catch (error) {
                    console.error("Reply error:", error);

                    showEnquiryMessage(
                        error.code === "permission-denied"
                            ? "Permission denied. Please check Firestore Rules."
                            : "Unable to send reply. Please try again.",
                        "error"
                    );

                    replyButton.disabled = false;
                    replyButton.textContent = "Send Reply";
                }
            });

            card.appendChild(replyForm);
            enquiriesList.appendChild(card);
        });

    } catch (error) {
        console.error("Loading enquiries error:", error);

        showEnquiryMessage(
            "Unable to load enquiries. Please refresh the page.",
            "error"
        );
    }
}

// ======================================
// AUTHENTICATION
// ======================================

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

        const profileRef = doc(db, "users", user.uid);
        const profileSnap = await getDoc(profileRef);

        if (!profileSnap.exists()) {
            await signOut(auth);
            window.location.href = "login.html";
            return;
        }

        currentProfile = profileSnap.data();

        if (!["owner", "room"].includes(currentProfile.accountType)) {
            await signOut(auth);
            window.location.href = "login.html";
            return;
        }

        currentUser = user;

        welcomeTitle.textContent =
            `Welcome, ${currentProfile.fullName || "Room Owner"}!`;

        await loadRoomListings();
        await loadEnquiries();

    } catch (error) {
        console.error("Dashboard error:", error);
        showMessage("Unable to load dashboard.", "error");
    }
});

// ======================================
// ADD ROOM LISTING
// ======================================

roomListingForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser) {
        showMessage("Please login again.", "error");
        return;
    }

    const roomName =
        document.getElementById("roomName").value.trim();

    const roomType =
        document.getElementById("roomType").value;

    const city =
        document.getElementById("roomCity").value.trim();

    const area =
        document.getElementById("roomArea").value.trim();

    const monthlyRent = Number(
        document.getElementById("monthlyRent").value
    );

    const capacityInput = document.getElementById("roomCapacity").value.trim();
    const capacity = capacityInput === "" ? null : Number(capacityInput);

    const accommodationFor =
        document.getElementById("roomGender").value;

    const facilities =
        document.getElementById("roomFacilities").value.trim();

    const contact =
        document.getElementById("roomContact").value.trim();

    const address =
        document.getElementById("roomAddress").value.trim();

    const description =
        document.getElementById("roomDescription").value.trim();

    if (
        !roomName || !roomType || !city || !area ||
        !monthlyRent || !accommodationFor ||
        !contact || !address
    ) {
        showMessage("Please fill all required fields.", "error");
        return;
    }

    if (monthlyRent <= 0 || (capacity !== null && (!Number.isFinite(capacity) || capacity <= 0))) {
        showMessage(
            "Enter valid rent and room capacity.",
            "error"
        );
        return;
    }

    if (!/^[6-9]\d{9}$/.test(contact)) {
        showMessage(
            "Enter a valid 10-digit mobile number.",
            "error"
        );
        return;
    }

    const roomPhotos = Array.from(document.getElementById("roomPhotos").files || []);
    const bathroomPhoto = document.getElementById("bathroomPhoto").files?.[0];
    if (roomPhotos.length < 3 || !bathroomPhoto) {
        showMessage("Upload at least 3 room photos and 1 bathroom photo before publishing.", "error");
        return;
    }
    const allPhotos = [...roomPhotos, bathroomPhoto];
    if (allPhotos.some(file => !file.type.startsWith("image/"))) {
        showMessage("Only image files are allowed.", "error"); return;
    }
    const addButton = document.getElementById("addRoomBtn");
    addButton.disabled = true; addButton.textContent = "Uploading photos…";

    try {
        const uploadedRoomUrls = await uploadStayFinderImages(roomPhotos, "rooms");
        const bathroomUrls = await uploadStayFinderImages([bathroomPhoto], "bathrooms");
        const bathroomPhotoUrl = bathroomUrls[0];
        const roomData = {
            ownerId: currentUser.uid,
            ownerName: currentProfile.fullName || "Room Owner",
            roomName,
            roomType,
            city,
            area,
            monthlyRent,
            ...(capacity === null ? {} : { capacity }),
            accommodationFor,
            facilities,
            contact,
            address,
            description,
            roomPhotos: uploadedRoomUrls,
            bathroomPhoto: bathroomPhotoUrl,
            status: "Active",
            createdAt: new Date().toISOString()
        };

        const createdRoom = await addDoc(
            collection(db, "roomListings"),
            roomData
        );
        await logActivity("create_listing", "roomListings", createdRoom.id, roomName || "Room listing");

        roomListingForm.reset();

        showMessage("Room listing added successfully!");
        addButton.textContent = "Add Room Listing";
        await loadRoomListings();

    } catch (error) {
        console.error("Adding room error:", error);

        const code = error?.code || "unknown-error";
        const detail = error?.message || "No additional error details.";
        showMessage(`Unable to add room listing (${code}): ${detail}`, "error");

    } finally {
        addButton.disabled = false;
        addButton.textContent = "Add Room Listing";
    }
});

// ======================================
// PROFILE
// ======================================

profileBtn.addEventListener("click", () => {
    if (!currentProfile) return;

    alert(
        `Name: ${currentProfile.fullName || ""}\n` +
        `Email: ${currentProfile.email || ""}\n` +
        `City: ${currentProfile.city || ""}`
    );
});

// ======================================
// LOGOUT
// ======================================

logoutBtn.addEventListener("click", async () => {
    try {
        logoutBtn.disabled = true;
        await signOut(auth);
        window.location.replace("index.html");

    } catch (error) {
        logoutBtn.disabled = false;
        console.error(error);
        alert("Logout failed. Please try again.");
    }
});