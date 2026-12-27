"use strict";
import { auth, db } from "./firebase.js";
import { onAuthStateChanged, signOut, reload, getIdToken } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { collection, getDocs, doc, updateDoc, deleteDoc, addDoc, setDoc, getDoc, query, orderBy, limit, serverTimestamp, writeBatch } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const ADMIN_EMAIL = "shubhampathade45@gmail.com";
const $ = (id) => document.getElementById(id);
const views = {
  overview: { title: "Overview", subtitle: "Monitor your StayFinder platform." },
  users: { title: "User management", subtitle: "Review student and owner profiles." },
  messListings: { title: "Mess listings", subtitle: "Verify, edit, activate, deactivate or remove mess listings." },
  roomListings: { title: "Room listings", subtitle: "Verify, edit, activate, deactivate or remove room listings." },
  shopListings: { title: "Shop listings", subtitle: "Manage shop records stored in the shopListings collection." },
  enquiries: { title: "Enquiries", subtitle: "Review student enquiries and owner responses." },
  conversations: { title: "Conversations", subtitle: "Review conversation metadata and messages for moderation." },
  activityLogs: { title: "Activity logs", subtitle: "Review recorded account and Admin actions." },
  settings: { title: "Platform settings", subtitle: "Manage basic platform-wide settings." }
};
const collectionFor = { users: "users", messListings: "messListings", roomListings: "roomListings", shopListings: "shopListings", enquiries: "enquiries", conversations: "conversations", activityLogs: "activityLogs" };
const state = { user: null, currentView: "overview", rows: [], collection: "", editingId: null, creating: false };
const field = (value) => value === undefined || value === null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
const safe = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function notify(message, isError = false) { $("globalNotice").textContent = message; $("globalNotice").classList.remove("hidden"); $("globalNotice").classList.toggle("error", isError); }
function clearNotice() { $("globalNotice").classList.add("hidden"); }
async function logAdmin(action, collectionName, recordId, details = "") {
  try {
    await addDoc(collection(db, "activityLogs"), {
      actorId: state.user.uid,
      actorEmail: state.user.email,
      actorRole: "admin",
      action,
      collection: collectionName,
      recordId: recordId || "",
      details: String(details).slice(0, 500),
      createdAt: serverTimestamp()
    });
  } catch (error) { console.warn("Could not write activity log:", error); }
}

async function loadCollection(name) {
  const snap = await getDocs(collection(db, name));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
async function refreshOverview() {
  const names = ["users", "messListings", "roomListings", "enquiries"];
  const results = await Promise.all(names.map(n => loadCollection(n)));
  $("statUsers").textContent = results[0].length;
  $("statMess").textContent = results[1].length;
  $("statRooms").textContent = results[2].length;
  $("statEnquiries").textContent = results[3].filter(x => (x.enquiryStatus || "Pending") === "Pending").length;
}

function showView(view) {
  if (!views[view]) return;
  state.currentView = view;
  $("pageTitle").textContent = views[view].title;
  $("pageSubtitle").textContent = views[view].subtitle;
  $("overviewView").classList.toggle("hidden", view !== "overview");
  $("dataView").classList.toggle("hidden", view === "overview");
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  clearNotice();
  if (view === "overview") refreshOverview().catch(e => notify(errorText(e), true));
  else loadCurrentView();
}
function errorText(error) { return error?.code === "permission-denied" ? "Permission denied. Check that the latest Firestore Rules were published." : (error?.message || "Something went wrong."); }

async function loadCurrentView() {
  const view = state.currentView;
  state.collection = collectionFor[view] || "";
  $("tableHeading").textContent = views[view].title;
  $("sectionStatus").textContent = "Loading...";
  $("tableArea").innerHTML = '<div class="loading">Loading records...</div>';
  $("searchInput").value = "";
  $("addRecordButton").classList.toggle("hidden", !["shopListings", "settings"].includes(view));
  $("sectionFootnote").textContent = view === "users" ? "Note: deleting a profile document does not remove the Firebase Authentication account. Use Suspend instead to block app login." : view === "activityLogs" ? "Logs only contain events that have been instrumented in the website. Current coverage includes account login/registration and Admin actions; older actions are not retroactively available." : view === "conversations" ? "Conversation content is private user communication. Use it only for legitimate safety, support or moderation purposes." : "Changes are applied directly to the Firestore document.";
  try {
    if (view === "settings") {
      const snap = await getDoc(doc(db, "platformSettings", "main"));
      state.rows = snap.exists() ? [{ id: "main", ...snap.data() }] : [];
    } else {
      state.rows = await loadCollection(state.collection);
    }
    if (view === "activityLogs") state.rows.sort((a,b) => String(b.createdAt?.seconds || b.createdAt || "").localeCompare(String(a.createdAt?.seconds || a.createdAt || "")));
    renderRows();
    $("sectionStatus").textContent = `${state.rows.length} record(s) loaded.`;
  } catch (error) {
    $("tableArea").innerHTML = `<div class="empty">${safe(errorText(error))}</div>`;
    $("sectionStatus").textContent = "Could not load records.";
  }
}

function renderRows() {
  const term = $("searchInput").value.trim().toLowerCase();
  const rows = state.rows.filter(row => !term || JSON.stringify(row).toLowerCase().includes(term));
  if (!rows.length) {
    $("tableArea").innerHTML = '<div class="empty">No records found.</div>';
    return;
  }
  const columns = {
    users: ["id", "fullName", "email", "accountType", "mobile", "accountStatus"],
    messListings: ["id", "messName", "ownerId", "city", "area", "monthlyPrice", "status"],
    roomListings: ["id", "roomName", "ownerId", "city", "area", "monthlyRent", "status"],
    shopListings: ["id", "shopName", "category", "ownerId", "city", "address", "contact", "status"],
    enquiries: ["id", "studentName", "ownerId", "listingName", "listingType", "enquiryStatus"],
    conversations: ["id", "studentId", "ownerId", "listingName", "listingType", "lastMessage"],
    activityLogs: ["id", "actorEmail", "action", "collection", "recordId", "details", "createdAt"],
    settings: ["id", "siteName", "maintenanceMode", "announcement"]
  };
  const cols = columns[state.currentView] || ["id"];
  let html = `<table><thead><tr>${cols.map(c=>`<th>${safe(c)}</th>`).join("")}${["messListings","roomListings","shopListings"].includes(state.currentView) ? "<th>Photos</th>" : ""}${state.currentView === "activityLogs" ? "" : "<th>Actions</th>"}</tr></thead><tbody>`;
  for (const row of rows) {
    html += `<tr>${cols.map(c=>`<td>${safe(field(row[c]))}</td>`).join("")}`;
    if (["messListings", "roomListings", "shopListings"].includes(state.currentView)) {
      const urls = state.currentView === "roomListings" ? [...(Array.isArray(row.roomPhotos) ? row.roomPhotos : []), ...(row.bathroomPhoto ? [row.bathroomPhoto] : [])] : (Array.isArray(row.photos) ? row.photos : []);
      const thumbs = urls.filter(Boolean).map((url, i) => `<a href="${safe(url)}" target="_blank" rel="noopener"><img src="${safe(url)}" alt="Listing photo ${i+1}" loading="lazy" style="width:64px;height:48px;object-fit:cover;border-radius:7px;margin:2px"></a>`).join("");
      html += `<td><div style="display:flex;gap:4px;flex-wrap:wrap;max-width:230px">${thumbs || "No photos"}</div><small>${urls.length} photo(s)</small></td>`;
    }
    if (state.currentView !== "activityLogs") {
      html += `<td><div class="actions"><button class="secondary" data-action="edit" data-id="${safe(row.id)}">View / Edit</button>`;
      if (state.currentView === "conversations") html += `<button class="secondary" data-action="messages" data-id="${safe(row.id)}">Messages</button>`;
      if (state.currentView === "users") html += `<button class="${row.accountStatus === "Suspended" ? "primary" : "secondary"}" data-action="suspend" data-id="${safe(row.id)}">${row.accountStatus === "Suspended" ? "Restore" : "Suspend"}</button>`;
      if (["messListings","roomListings","shopListings"].includes(state.currentView)) html += `<button class="secondary" data-action="toggle" data-id="${safe(row.id)}">${row.status === "Active" ? "Deactivate" : "Activate"}</button>`;
      if (state.currentView !== "settings") html += `<button class="danger" data-action="delete" data-id="${safe(row.id)}">Delete</button>`; html += `</div></td>`;
    }
    html += `</tr>`;
  }
  html += "</tbody></table>";
  $("tableArea").innerHTML = html;
  $("tableArea").querySelectorAll("button[data-action]").forEach(btn => btn.addEventListener("click", () => handleAction(btn.dataset.action, btn.dataset.id)));
}

function openEditor(title, data, id = null, creating = false) {
  state.editingId = id; state.creating = creating;
  $("editorTitle").textContent = title;
  $("editorStatus").textContent = "";
  $("jsonEditor").value = JSON.stringify(data, null, 2);
  $("editorModal").classList.remove("hidden");
}
function closeEditor() { $("editorModal").classList.add("hidden"); }

async function handleAction(action, id) {
  const row = state.rows.find(r => r.id === id);
  if (!row) return;
  const name = state.collection || "platformSettings";
  try {
    if (action === "messages") { await showConversationMessages(id); return; }
    if (action === "edit") {
      if (state.currentView === "settings") { const editable = { ...row }; delete editable.id; openEditor("Edit platform settings", editable, "main", false); return; }
      const editable = { ...row }; delete editable.id;
      openEditor(`Edit ${name} · ${id}`, editable, id, false);
    } else if (action === "delete") {
      if (!confirm(`Permanently delete this ${name} record? This cannot be undone.`)) return;
      await deleteDoc(doc(db, name, id));
      await logAdmin("delete", name, id, "Admin deleted record");
      await loadCurrentView();
    } else if (action === "toggle") {
      const next = row.status === "Active" ? "Inactive" : "Active";
      await updateDoc(doc(db, name, id), { status: next, adminUpdatedAt: new Date().toISOString() });
      await logAdmin(next === "Active" ? "activate" : "deactivate", name, id, `Status changed to ${next}`);
      await loadCurrentView();
    } else if (action === "suspend") {
      const next = row.accountStatus === "Suspended" ? "Active" : "Suspended";
      if (!confirm(`${next} this user profile?`)) return;
      await updateDoc(doc(db, "users", id), { accountStatus: next, adminUpdatedAt: new Date().toISOString() });
      await logAdmin(next === "Suspended" ? "suspend_user" : "restore_user", "users", id, `accountStatus=${next}`);
      await loadCurrentView();
    }
  } catch (error) { notify(errorText(error), true); }
}

$("saveEditor").addEventListener("click", async () => {
  let data;
  try { data = JSON.parse($("jsonEditor").value); }
  catch { $("editorStatus").textContent = "Invalid JSON. Correct the format and try again."; return; }
  if (!data || Array.isArray(data) || typeof data !== "object") { $("editorStatus").textContent = "Enter a JSON object."; return; }
  if (state.collection === "users" && data.email && data.email.toLowerCase() === ADMIN_EMAIL && state.editingId !== state.user.uid) { $("editorStatus").textContent = "The reserved Admin email cannot be assigned to another profile."; return; }
  const btn = $("saveEditor"); btn.disabled = true;
  try {
    if (state.currentView === "settings") {
      await setDoc(doc(db, "platformSettings", "main"), data, { merge: true });
      await logAdmin("update_settings", "platformSettings", "main", "Platform settings updated");
    } else if (state.creating) {
      const ref = await addDoc(collection(db, state.collection), data);
      await logAdmin("create", state.collection, ref.id, "Admin created record");
    } else {
      if (state.currentView === "settings") { await setDoc(doc(db, "platformSettings", "main"), { ...data, adminUpdatedAt: new Date().toISOString() }, { merge: true }); }
      else { await updateDoc(doc(db, state.collection, state.editingId), { ...data, adminUpdatedAt: new Date().toISOString() }); }
      await logAdmin("update", name, state.editingId, "Admin updated record");
    }
    closeEditor(); await loadCurrentView();
  } catch (error) { $("editorStatus").textContent = errorText(error); }
  finally { btn.disabled = false; }
});

$("addRecordButton").addEventListener("click", () => {
  if (state.currentView === "shopListings") openEditor("Create shop listing", { shopName: "", ownerId: "", city: "", area: "", address: "", contact: "", description: "", status: "Pending", createdAt: new Date().toISOString() }, null, true);
  else if (state.currentView === "settings") openEditor("Platform settings", { siteName: "StayFinder", maintenanceMode: false, announcement: "" }, "main", false);
});
$("cancelEditor").addEventListener("click", closeEditor);
$("closeMessages").addEventListener("click", () => $("messagesModal").classList.add("hidden"));
$("messagesModal").addEventListener("click", e => { if (e.target === $("messagesModal")) $("messagesModal").classList.add("hidden"); });
async function showConversationMessages(conversationId) {
  $("messagesTitle").textContent = `Messages · ${conversationId}`;
  $("messagesList").innerHTML = '<div class="loading">Loading messages...</div>';
  $("messagesModal").classList.remove("hidden");
  try {
    const snap = await getDocs(collection(db, "conversations", conversationId, "messages"));
    if (snap.empty) { $("messagesList").innerHTML = '<div class="empty">No messages in this conversation.</div>'; return; }
    const messages = snap.docs.map(d => ({id:d.id, ...d.data()}));
    messages.sort((a,b) => Number(a.createdAt?.seconds || 0) - Number(b.createdAt?.seconds || 0));
    const toolbar = `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 0;position:sticky;top:0;background:#fff;z-index:1"><label style="display:flex;gap:7px;align-items:center"><input type="checkbox" id="selectAllChatMessages"> Select all</label><button class="danger" id="deleteSelectedChatMessages" disabled>Delete selected</button><span id="selectedChatMessageCount" style="font-size:12px;color:#746b80">0 selected</span></div>`;
    const list = messages.map(m => `<div style="padding:12px;border-bottom:1px solid #eee9f5"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-select-message="${safe(m.id)}"><strong style="font-size:12px">${safe(m.senderId || "Unknown sender")}</strong></label><button class="danger" data-delete-message="${safe(m.id)}">Delete</button></div><p style="font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere">${safe(m.text || "")}</p></div>`).join("");
    $("messagesList").innerHTML = toolbar + list;
    const selected = () => [...$("messagesList").querySelectorAll('[data-select-message]:checked')].map(el => el.dataset.selectMessage);
    const updateSelection = () => { const count = selected().length; $("deleteSelectedChatMessages").disabled = count === 0; $("selectedChatMessageCount").textContent = `${count} selected`; const boxes=[...$("messagesList").querySelectorAll('[data-select-message]')]; $("selectAllChatMessages").checked = boxes.length > 0 && count === boxes.length; };
    $("selectAllChatMessages").addEventListener("change", e => { $("messagesList").querySelectorAll('[data-select-message]').forEach(box => box.checked=e.target.checked); updateSelection(); });
    $("messagesList").querySelectorAll('[data-select-message]').forEach(box => box.addEventListener('change', updateSelection));
    $("deleteSelectedChatMessages").addEventListener('click', async () => {
      const ids=selected(); if (!ids.length || !confirm(`Permanently delete ${ids.length} selected message(s)?`)) return;
      try { const batch=writeBatch(db); ids.forEach(id=>batch.delete(doc(db,"conversations",conversationId,"messages",id))); await batch.commit(); await logAdmin("bulk_delete_messages","conversations/messages",ids.join(","),`Deleted ${ids.length} messages from conversation ${conversationId}`); await showConversationMessages(conversationId); }
      catch(error){ notify(errorText(error),true); }
    });
    $("messagesList").querySelectorAll("[data-delete-message]").forEach(btn => btn.addEventListener("click", async () => {
      if (!confirm("Delete this chat message permanently?")) return;
      try { await deleteDoc(doc(db, "conversations", conversationId, "messages", btn.dataset.deleteMessage)); await logAdmin("delete_message", "conversations/messages", btn.dataset.deleteMessage, `Conversation ${conversationId}`); await showConversationMessages(conversationId); }
      catch (error) { notify(errorText(error), true); }
    }));
  } catch (error) { $("messagesList").innerHTML = `<div class="empty">${safe(errorText(error))}</div>`; }
}
$("editorModal").addEventListener("click", e => { if (e.target === $("editorModal")) closeEditor(); });
$("searchInput").addEventListener("input", renderRows);
$("refreshButton").addEventListener("click", () => state.currentView === "overview" ? refreshOverview().catch(e=>notify(errorText(e),true)) : loadCurrentView());
document.querySelectorAll(".nav-btn").forEach(btn => btn.addEventListener("click", () => showView(btn.dataset.view)));
$("logoutButton").addEventListener("click", async () => { $("logoutButton").disabled = true; try { await signOut(auth); window.location.replace("login.html"); } catch (e) { notify(errorText(e), true); $("logoutButton").disabled = false; } });

onAuthStateChanged(auth, async user => {
  if (!user) { window.location.replace("login.html"); return; }
  try {
    await reload(user); await getIdToken(user, true);
    if (!user.emailVerified || (user.email || "").toLowerCase() !== ADMIN_EMAIL) { await signOut(auth); window.location.replace("login.html"); return; }
    state.user = user; $("adminEmail").textContent = user.email; showView("overview");
    await logAdmin("admin_login", "auth", user.uid, "Admin signed in");
  } catch (error) { console.error(error); await signOut(auth); window.location.replace("login.html"); }
});
