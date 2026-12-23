# Architecture

GitHub holds the code. GitHub Actions tests it and publishes the website to Firebase Hosting.

The original plan was FastAPI, MySQL (XAMPP) and Redis. It was replaced so that nothing has to run on a personal computer. That version is in the Git history.

| Original plan | Now |
| --- | --- |
| FastAPI accounts, sessions, password hashing | Firebase Authentication (email, Google, verification, password reset). It hashes passwords with its own scrypt, not Argon2id |
| MySQL tables | Firestore documents, guarded by `firestore.rules` |
| Redis presence and queues | Realtime Database for presence, Firestore transactions for matching |
| WebSocket signaling and chat | Firestore / Realtime Database live updates |
| Trusted server code | Cloud Functions (needs the Blaze plan) |
| Coturn | a managed TURN service, with temporary credentials issued by a function |
| nginx, HTTPS | Firebase Hosting |

## Decisions

- **Call media never touches Firebase.** It goes browser to browser through the TURN relay, so strangers do not see each other's IP address.
- **Browsers are not trusted.** Matching, bans, age checks and admin roles must run in functions, because anyone can change code in their own browser.
- **The database is closed by default.** Each phase opens only what it needs in `firestore.rules`, and `frontend/rules-tests` proves it on every push.
- **No config file.** Hosting serves the project's public settings at `/__/firebase/init.json`.
- **Search engines are told not to index the site** (`X-Robots-Tag` in `firebase.json`) until launch.

## Design system

Colors live in `frontend/src/styles/tokens.css`, and `tokens.test.ts` fails if text contrast drops below WCAG AA. Glass has three levels, chosen in `utils/appearance.ts`:

| Level | When | What |
| --- | --- | --- |
| full | most devices | blur; plus edge refraction in Chromium browsers |
| lite | 4 or fewer CPU threads, or 3 GB memory or less | smaller blur, still background |
| solid | Reduce transparency, in the app or the device | opaque surfaces |

Use the `glass` class by default. `LensSurface` (refraction) costs more, so keep it for surfaces that float over moving content.
