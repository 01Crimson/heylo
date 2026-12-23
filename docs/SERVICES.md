# Outside services

| Service | Used for | Phase | Credentials |
| --- | --- | --- | --- |
| Firebase Hosting | serving the website | 1 (configured) | your Google login, through the Firebase CLI |
| Firebase Authentication | Continue with Google | 2 | web config (public), service account (secret) |
| Email provider | verification and password reset | 2 | SMTP or API key (secret) |
| Firebase Cloud Messaging | push notifications | 8 | same service account |
| TURN server (Coturn) | relaying calls | 6 | shared secret |
| Server for FastAPI, MySQL, Redis | everything Firebase does not run | 12 | host-specific |

Firebase sits beside MySQL. MySQL stays the only home of accounts, friends and messages; the backend verifies Firebase's Google sign-in and then opens Heylo's own session.

## Firebase Hosting

`firebase.json` is ready. To try it locally:

```powershell
npm install -g firebase-tools
cd frontend; npm run build; cd ..
firebase emulators:start --only hosting --project demo-heylo
```

To deploy later, create a project at <https://console.firebase.google.com>, run `firebase login` and `firebase use --add`, then `firebase deploy --only hosting`. **Wait until Phase 9 is finished**, and until `VITE_API_BASE_URL` points to a live backend: Firebase Hosting serves only the website, not the API.

## Never commit

`.env`, and the Firebase service account JSON file. The repository is public, and `.gitignore` already covers both.
