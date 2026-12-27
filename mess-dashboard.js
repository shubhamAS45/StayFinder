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

// =====================================
// STAYFINDER - MESS OWNER DASHBOARD
// =====================================

const ownerName = document.getElementById("ownerName");
const welcomeTitle = document.getElementById("welcomeTitle");

const logoutBtn = document.getElementById("logoutBtn");
const profileBtn = document.getElementById("profileBtn");

const messListingForm = document.getElementById("messListingForm");
const listingMessage = document.getElementById("listingMessage");

const messListings = document.getElementById("messListings");
const emptyListings = document.getElementById("emptyListings");

const totalListings = document.getElementById("totalListings");
const totalEnquiries = document.getElementById("totalEnquiries");
const listingStatus = document.getElementById("listingStatus");

// Enquiry elements
const enquiriesList = document.getElementById("enquiriesList");
const enquiryEmpty = document.getElementById("enquiryEmpty");
const enquiriesMessage = document.getElementById("enquiriesMessage");

let currentUser = null;
let currentProfile = null;

// =====================================
// AUTHENTICATION CHECK
// =====================================

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  try {
    await reload(user);

    if (!user.emailVerified) {
      alert("Please verify your email first.");
      await signOut(auth);
      window.location.href = "login.html";
      return;
    }

    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      alert("User profile not found.");
      await signOut(auth);
      window.location.href = "login.html";
      return;
    }

    const profile = userSnap.data();

    if (!["owner", "mess"].includes(profile.accountType)) {
      const roleDashboard = {
        student: "student-dash.html",
        owner: "owner-dashboard.html",
        room: "owner-dashboard.html"
      };
      window.location.replace(roleDashboard[profile.accountType] || "login.html");
      return;
    }

    currentUser = user;
    currentProfile = profile;

    const name = profile.fullName || "Mess Owner";

    ownerName.textContent = name;
    welcomeTitle.textContent = `Welcome, ${name}!`;

    await loadMessListings();
    await loadEnquiries();

  } catch (error) {
    console.error("Dashboard error:", error);
    alert("Unable to load dashboard. Please login again.");
  }
});

// =====================================
// ADD MESS LISTING
// =====================================

messListingForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser || !currentProfile) {
    listingMessage.textContent = "Your owner profile is still loading. Refresh the page and try again.";
    listingMessage.style.color = "red";
    return;
  }

  const submitButton = document.getElementById("addMessBtn");

  const messData = {
    ownerId: currentUser.uid,
    ownerName: currentProfile.fullName || "Mess Owner",

    messName: document.getElementById("messName").value.trim(),
    messType: document.getElementById("messType").value,

    city: document.getElementById("messCity").value.trim(),
    area: document.getElementById("messArea").value.trim(),

    monthlyPrice: Number(
      document.getElementById("monthlyPrice").value
    ),

    mealPlan: document.getElementById("mealPlan").value,

    contact: document.getElementById("messContact").value.trim(),
    address: document.getElementById("messAddress").value.trim(),

    description: document.getElementById("messDescription").value.trim(),

    status: "Active",
    createdAt: new Date().toISOString()
  };

  if (
    !messData.messName ||
    !messData.city ||
    !messData.area ||
    !messData.contact ||
    !messData.address ||
    !messData.monthlyPrice ||
    messData.monthlyPrice <= 0
  ) {
    listingMessage.textContent = "Please fill all required details correctly.";
    return;
  }

  const messPhotos = Array.from(document.getElementById("messPhotos").files || []);
  if (messPhotos.length < 3 || messPhotos.some(file => !file.type.startsWith("image/"))) {
    listingMessage.textContent = "Upload at least 3 valid tiffin/food photos before publishing.";
    listingMessage.style.color = "red"; return;
  }

  try {
    submitButton.disabled = true;
    submitButton.textContent = "Uploading photos...";
    const photoUrls = await uploadStayFinderImages(messPhotos, "mess");
    messData.photos = photoUrls;
    submitButton.textContent = "Publishing...";
    const createdListing = await addDoc(collection(db, "messListings"), messData);
    await logActivity("create_listing", "messListings", createdListing.id, messData.messName || "Mess listing");

    listingMessage.textContent = "Mess listing added successfully!";
    listingMessage.style.color = "green";

    messListingForm.reset();

    await loadMessListings();

  } catch (error) {
    console.error("Add listing error:", error);

    listingMessage.textContent = `Unable to add mess listing (${error?.code || "unknown-error"}): ${error?.message || "Please check Firebase permissions."}`;

    listingMessage.style.color = "red";

  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Add Mess Listing";
  }
});

// =====================================
// LOAD OWNER MESS LISTINGS
// =====================================

async function loadMessListings() {
  if (!currentUser) return;

  try {
    const listingsQuery = query(
      collection(db, "messListings"),
      where("ownerId", "==", currentUser.uid)
    );

    const snapshot = await getDocs(listingsQuery);

    messListings.innerHTML = "";

    totalListings.textContent = snapshot.size;

    listingStatus.textContent = snapshot.size > 0
      ? "Active"
      : "No Listings";

    emptyListings.style.display =
      snapshot.empty ? "block" : "none";

    const listings = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));

    listings.sort((a, b) =>
      (b.createdAt || "").localeCompare(a.createdAt || "")
    );

    listings.forEach((listing) => {
      const card = document.createElement("div");
      card.className = "listing-card";

      const title = document.createElement("h3");
      title.textContent = listing.messName || "Mess";

      const details = document.createElement("p");
      details.textContent =
        `${listing.messType || ""} | ${listing.mealPlan || ""} | ₹${listing.monthlyPrice}/month`;

      const location = document.createElement("p");
      location.textContent =
        `${listing.area || ""}, ${listing.city || ""}`;

      const status = document.createElement("p");
      status.textContent = `Status: ${listing.status || "Active"}`;

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Edit Listing";
      editButton.style.marginRight = "8px";
      editButton.addEventListener("click", async () => {
        const fields = [
          ["messName", "Mess name", listing.messName],
          ["messType", "Food category (veg / non-veg / both)", listing.messType],
          ["city", "City", listing.city],
          ["area", "Area", listing.area],
          ["monthlyPrice", "Monthly price (₹)", listing.monthlyPrice],
          ["mealPlan", "Meal plan", listing.mealPlan],
          ["contact", "Contact number", listing.contact],
          ["address", "Full address", listing.address],
          ["description", "Description", listing.description]
        ];
        const updated = {};
        for (const [key, label, current] of fields) {
          const value = prompt(`Update ${label}:`, String(current ?? ""));
          if (value === null) return;
          updated[key] = key === "monthlyPrice" ? Number(value) : value.trim();
        }
        if (!updated.messName || !updated.city || !updated.area ||
            !updated.contact || !updated.address ||
            !Number.isFinite(updated.monthlyPrice) || updated.monthlyPrice <= 0) {
          alert("Please enter valid required details.");
          return;
        }
        if (!/^[6-9][0-9]{9}$/.test(updated.contact)) {
          alert("Enter a valid 10-digit Indian mobile number.");
          return;
        }
        try {
          await updateDoc(doc(db, "messListings", listing.id), updated);
          await loadMessListings();
          listingMessage.textContent = "Mess listing updated successfully!";
          listingMessage.style.color = "green";
        } catch (error) {
          console.error("Edit listing error:", error);
          alert(error.code === "permission-denied"
            ? "Permission denied. Check Firestore rules."
            : "Unable to update listing.");
        }
      });

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Delete Listing";

      deleteButton.addEventListener("click", async () => {
        const confirmDelete = confirm(
          "Are you sure you want to delete this listing?"
        );

        if (!confirmDelete) return;

        try {
          await deleteDoc(doc(db, "messListings", listing.id));

          await loadMessListings();

        } catch (error) {
          console.error("Delete error:", error);
          alert("Unable to delete listing.");
        }
      });

      card.append(title, details, location, status, editButton, deleteButton);
      messListings.appendChild(card);
    });

  } catch (error) {
    console.error("Load listings error:", error);
    listingMessage.textContent = "Unable to load your listings.";
  }
}

// =====================================
// LOAD STUDENT ENQUIRIES
// =====================================

async function loadEnquiries() {
  if (!currentUser) return;

  try {
    enquiriesMessage.textContent = "Loading enquiries...";

    const enquiriesQuery = query(
      collection(db, "enquiries"),
      where("ownerId", "==", currentUser.uid)
    );

    const snapshot = await getDocs(enquiriesQuery);

    enquiriesList.innerHTML = "";

    totalEnquiries.textContent = snapshot.size;

    enquiryEmpty.style.display =
      snapshot.empty ? "block" : "none";

    enquiriesMessage.textContent = "";

    const enquiries = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));

    enquiries.sort((a, b) =>
      (b.createdAt || "").localeCompare(a.createdAt || "")
    );

    enquiries.forEach((enquiry) => {
      createEnquiryCard(enquiry);
    });

  } catch (error) {
    console.error("Load enquiries error:", error);

    enquiriesMessage.textContent =
      "Unable to load enquiries. Please refresh the page.";

    enquiriesMessage.style.color = "red";
  }
}

// =====================================
// CREATE ENQUIRY CARD
// =====================================

function createEnquiryCard(enquiry) {
  const card = document.createElement("div");
  card.className = "enquiry-card";

  const top = document.createElement("div");
  top.className = "enquiry-top";

  const studentInfo = document.createElement("div");

  const studentName = document.createElement("h3");
  studentName.textContent = enquiry.studentName || "Student";

  const studentEmail = document.createElement("div");
  studentEmail.className = "enquiry-meta";
  studentEmail.textContent = enquiry.studentEmail || "Email not available";

  const listingInfo = document.createElement("div");
  listingInfo.className = "enquiry-meta";
  listingInfo.textContent =
    `Mess: ${enquiry.listingName || "Mess Listing"}`;

  studentInfo.append(studentName, studentEmail, listingInfo);

  const status = document.createElement("span");
  status.className = "enquiry-status";

  const isResponded = enquiry.enquiryStatus === "Responded";

  status.textContent = isResponded ? "Responded" : "Pending";

  if (isResponded) {
    status.classList.add("responded");
  }

  top.append(studentInfo, status);

  const messageTitle = document.createElement("strong");
  messageTitle.textContent = "Student Message";

  const message = document.createElement("div");
  message.className = "enquiry-message";
  message.textContent = enquiry.message || "No message";

  card.append(top, messageTitle, message);

  if (enquiry.ownerReply) {
    const replyBox = document.createElement("div");
    replyBox.className = "owner-reply-box";

    const replyTitle = document.createElement("strong");
    replyTitle.textContent = "Your Reply";

    const replyText = document.createElement("p");
    replyText.textContent = enquiry.ownerReply;

    replyBox.append(replyTitle, replyText);
    card.appendChild(replyBox);
  }

  const replyForm = document.createElement("form");

  const replyInput = document.createElement("textarea");
  replyInput.className = "enquiry-reply";
  replyInput.placeholder = "Write your reply to the student...";
  replyInput.maxLength = 1000;
  replyInput.required = true;
  replyInput.value = enquiry.ownerReply || "";

  const replyButton = document.createElement("button");
  replyButton.type = "submit";
  replyButton.className = "reply-btn";
  replyButton.textContent = enquiry.ownerReply
    ? "Update Reply"
    : "Send Reply";

  const feedback = document.createElement("p");
  feedback.style.fontSize = "13px";
  feedback.style.marginTop = "10px";

  replyForm.append(replyInput, replyButton, feedback);

  replyForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const reply = replyInput.value.trim();

    if (!reply) {
      feedback.textContent = "Please enter your reply.";
      feedback.style.color = "red";
      return;
    }

    if (reply.length > 1000) {
      feedback.textContent = "Reply must be within 1000 characters.";
      feedback.style.color = "red";
      return;
    }

    try {
      replyButton.disabled = true;
      replyButton.textContent = "Sending...";

      await updateDoc(
        doc(db, "enquiries", enquiry.id),
        {
          ownerReply: reply,
          replyAt: new Date().toISOString(),
          enquiryStatus: "Responded"
        }
      );

      feedback.textContent = "Reply sent successfully!";
      feedback.style.color = "green";

      await loadEnquiries();

    } catch (error) {
      console.error("Reply error:", error);

      feedback.textContent =
        error.code === "permission-denied"
          ? "Permission denied. Please check Firestore rules."
          : "Unable to send reply. Please try again.";

      feedback.style.color = "red";

      replyButton.disabled = false;
      replyButton.textContent = "Send Reply";
    }
  });

  card.appendChild(replyForm);
  enquiriesList.appendChild(card);
}

// =====================================
// PROFILE BUTTON
// =====================================

profileBtn.addEventListener("click", () => {
  if (!currentProfile) return;

  alert(
    `Name: ${currentProfile.fullName || "N/A"}\n` +
    `Email: ${currentProfile.email || "N/A"}\n` +
    `City: ${currentProfile.city || "N/A"}`
  );
});

// =====================================
// LOGOUT
// =====================================

logoutBtn.addEventListener("click", async () => {
  try {
    logoutBtn.disabled = true;
    await signOut(auth);
    window.location.replace("index.html");

  } catch (error) {
    logoutBtn.disabled = false;
    console.error("Logout error:", error);
    alert("Logout failed. Please try again.");
  }
});