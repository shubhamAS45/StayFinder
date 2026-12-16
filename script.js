"use strict";

/* ==========================================
   STAYFINDER - FIXED COMPLETE JAVASCRIPT
   Search + Filters + Modal + Theme Switcher
========================================== */

/* ========== ELEMENTS ========== */

const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const typeFilter = document.getElementById("typeFilter");
const maxBudget = document.getElementById("maxBudget");

const allCards = document.querySelectorAll(
  ".listing-card[data-type][data-price]"
);

const noResults = document.getElementById("noResults");
const roomSection = document.getElementById("rooms");
const messSection = document.getElementById("mess");


/* ========== SEARCH SYSTEM ========== */

function filterProperties() {
  const searchText = searchInput.value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  const selectedType = typeFilter.value;
  const budgetValue = maxBudget.value;

  let visibleCount = 0;
  let visibleRooms = 0;
  let visibleMess = 0;

  allCards.forEach((card) => {
    const cardType = card.dataset.type.toLowerCase();
    const cardPrice = Number(card.dataset.price);

    const searchableText = (
      card.innerText + " " + (card.dataset.search || "")
    ).toLowerCase();

    const matchesSearch =
      searchText === "" || searchableText.includes(searchText);

    const matchesType =
      selectedType === "all" || cardType === selectedType;

    const matchesBudget =
      budgetValue === "all" ||
      cardPrice <= Number(budgetValue);

    const shouldShow =
      matchesSearch && matchesType && matchesBudget;

    card.hidden = !shouldShow;

    if (shouldShow) {
      visibleCount++;

      if (cardType === "mess") {
        visibleMess++;
      } else {
        visibleRooms++;
      }
    }
  });

  roomSection.hidden = visibleRooms === 0;
  messSection.hidden = visibleMess === 0;
  noResults.hidden = visibleCount !== 0;
}


/* SEARCH EVENTS */

searchBtn.addEventListener("click", filterProperties);
searchInput.addEventListener("input", filterProperties);

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    filterProperties();
  }
});

typeFilter.addEventListener("change", filterProperties);
maxBudget.addEventListener("change", filterProperties);


/* ========== PROPERTY DETAILS MODAL ========== */

const propertyModal = document.getElementById("propertyModal");
const closeModal = document.getElementById("closeModal");

const modalImage = document.getElementById("modalImage");
const modalTitle = document.getElementById("modalTitle");
const modalLocation = document.getElementById("modalLocation");
const modalPrice = document.getElementById("modalPrice");
const modalType = document.getElementById("modalType");
const modalDescription = document.getElementById("modalDescription");

const contactOwner = document.getElementById("contactOwner");


/* OPEN MODAL */

document.querySelectorAll(".details-btn").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".listing-card");

    if (!card) return;

    const image = card.querySelector("img");
    const title = card.querySelector("h3");
    const location = card.querySelector(".location");
    const price = card.querySelector(".price");
    const type = card.querySelector(".listing-type");
    const description = card.querySelector(
      ".listing-info > p:not(.location)"
    );

    modalImage.src = image ? image.src : "";
    modalImage.alt = image ? image.alt : "Property image";

    modalTitle.textContent = title ? title.textContent : "Property Details";
    modalLocation.textContent = location ? location.textContent : "";
    modalPrice.textContent = price ? price.textContent.trim() : "";
    modalType.textContent = type ? type.textContent : "";
    modalDescription.textContent = description
      ? description.textContent
      : "";

    propertyModal.classList.add("show");
    document.body.style.overflow = "hidden";
  });
});


/* CLOSE MODAL */

function hideModal() {
  propertyModal.classList.remove("show");
  document.body.style.overflow = "";
}

closeModal.addEventListener("click", hideModal);

propertyModal.addEventListener("click", (event) => {
  if (event.target === propertyModal) {
    hideModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    hideModal();
  }
});


/* CONTACT OWNER - DEMO */

contactOwner.addEventListener("click", () => {
  alert(
    "Thank you for your interest! Owner contact functionality will be added soon."
  );
});


/* ========== THEME SWITCHER ========== */

const themeButtons = document.querySelectorAll(".theme-option");

const availableThemes = [
  "botanical",
  "ocean",
  "earth",
  "lavender"
];


/* APPLY THEME */

function applyTheme(themeName) {
  if (!availableThemes.includes(themeName)) {
    themeName = "botanical";
  }

  document.body.dataset.theme = themeName;

  themeButtons.forEach((button) => {
    const isActive = button.dataset.theme === themeName;

    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  try {
    localStorage.setItem("stayfinder-theme", themeName);
  } catch (error) {
    console.warn("Theme preference could not be saved.");
  }
}


/* THEME BUTTON EVENTS */

themeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    applyTheme(button.dataset.theme);
  });
});


/* LOAD SAVED THEME */

let savedTheme = "botanical";

try {
  savedTheme = localStorage.getItem("stayfinder-theme") || "botanical";
} catch (error) {
  console.warn("Saved theme could not be loaded.");
}

applyTheme(savedTheme);


/* ========== INITIAL PAGE LOAD ========== */

filterProperties();

console.log("StayFinder JavaScript loaded successfully!");