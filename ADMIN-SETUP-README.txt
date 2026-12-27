STAYFINDER ADMIN CONSOLE - SETUP

1. Extract this ZIP and upload/replace the project files in your GitHub repository.
2. Firebase Console > Authentication > Users: create the one Admin account with shubhampathade45@gmail.com if it does not already exist. Use a strong private password and verify the email address. Never put the password in source code.
3. Firebase Console > Firestore Database > Rules: publish the complete contents of firestore.rules from this ZIP.
4. Deploy the site and open login.html. Choose Login as Admin and sign in with the authorized verified email.

ADMIN FEATURES INCLUDED
- Overview counts for user profiles, mess listings, room listings and pending enquiries.
- User profile view/edit, suspend/restore and profile-document deletion.
- Mess/room listing view/edit, activate/deactivate and delete.
- Shop listing management in shopListings (Admin-only until a shop-owner workflow exists).
- Enquiry moderation and deletion.
- Conversation review and chat-message deletion.
- Activity log viewer and Admin action logging.
- Platform settings document at platformSettings/main.

IMPORTANT LIMITATIONS
- The Admin dashboard operates on Firestore documents. Deleting a user profile does NOT delete the Firebase Authentication account. Firebase Auth account deletion/disable requires a trusted Admin SDK backend or Firebase Console.
- Shop listing management is Admin-only. The existing website does not yet have a complete owner-side shop submission workflow.
- Activity logs are not retroactive. This version records standard user login, mess/room listing creation, chat-message sends and Admin actions. Other events need explicit instrumentation to be included.
- The dashboard does not expose user passwords and cannot retrieve them.
- Conversation/message access is sensitive. Use only for legitimate support and moderation.
- Verify all features in a Firebase test project before relying on them in production.
