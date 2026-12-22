"use strict";
// StayFinder homepage interactions. Search routes to the existing room/mess pages;
// wishlist count is a UI-ready local preference counter, not a server-synced list.
const searchForm = document.getElementById("globalSearch");
const searchInput = document.getElementById("searchInput");
if (searchForm && searchInput) {
  searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const term = searchInput.value.trim().toLowerCase();
    if (/mess|food|meal|tiffin/.test(term)) location.href = "./find-mess.html";
    else if (/shop|store|xerox|print|scholarship|service/.test(term)) location.href = "./nearby-services.html";
    else location.href = "./find-room.html";
  });
}
const count = document.getElementById("wishlistCount");
if (count) {
  try { count.textContent = String(JSON.parse(localStorage.getItem("stayfinder-wishlist") || "[]").length); }
  catch (_) { count.textContent = "0"; }
}
const year = document.getElementById("currentYear");
if (year) year.textContent = new Date().getFullYear();
const toggle = document.getElementById("chatToggle");
const panel = document.getElementById("chatPanel");
if (toggle && panel) toggle.addEventListener("click", () => {
  const opening = panel.hidden;
  panel.hidden = !opening;
  toggle.setAttribute("aria-expanded", String(opening));
});
