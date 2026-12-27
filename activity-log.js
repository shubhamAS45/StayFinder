"use strict";
import { auth, db } from "./firebase.js";
import { addDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// Best-effort activity recording. Firestore Rules bind each user log to the
// currently authenticated UID and email; Admin events are written by the Admin console.
export async function logActivity(action, targetCollection = "", recordId = "", details = "") {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  try {
    await addDoc(collection(db, "activityLogs"), {
      actorId: user.uid,
      actorEmail: user.email || "",
      actorRole: "user",
      action: String(action).slice(0, 100),
      collection: String(targetCollection).slice(0, 100),
      recordId: String(recordId).slice(0, 150),
      details: String(details).slice(0, 500),
      createdAt: serverTimestamp()
    });
  } catch (error) {
    // Logging should never block the main website action.
    console.warn("Activity log skipped:", error);
  }
}
