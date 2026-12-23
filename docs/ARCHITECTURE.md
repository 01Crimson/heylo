# Architecture

GitHub holds the code. GitHub Actions tests it and publishes the website to Firebase Hosting.

The original plan was FastAPI, MySQL (XAMPP) and Redis. It was replaced so that nothing has to run on a personal computer. That version is in the Git history.

| Original plan | Now |
| --- | --- |
| FastAPI accounts, password hashing | Firebase Authentication. It hashes passwords with its own scrypt, not Argon2id |
| MySQL tables | Firestore documents, guarded by `firestore.rules` |
| Redis queues, locks, presence | `sessions` documents claimed in transactions, `presence` heartbeats |
| WebSocket signaling | live `calls/{id}/signals` documents |
| Server jobs | scheduled GitHub Actions running `tools/*.mjs` |
| Coturn | Cloudflare TURN, with passwords that last 24 hours |
| nginx, HTTPS | Firebase Hosting |

## Decisions

- **No server means the database rules are the server.** Browsers are not trusted. The rules check age, bans, blocks, both people's required preferences, and that each person is in one stranger call at most. What they cannot check is taste: a modified browser could ignore the compatibility score and pick any person who fits.
- **Matching** (`services/matching.ts`): each person waits in `sessions/{uid}` and looks for others every few seconds. Whoever finds a fit creates the call and marks both entries in one transaction. The score and weights are in `matching/score.ts`.
- **Calls** (`webrtc/PeerCall.ts`) always use the relay, so people never learn each other's IP address. Without a valid relay password there are no calls.
- **Call chat** goes directly between the browsers and is never stored. A report can include the reporter's own copy, only if they agree.
- **Hidden profile details** are left out of the public documents, not just hidden on screen. Someone who hides their gender or country is only matched with people who have no wish about it.
- **Online count** uses random IDs, so it can be counted without showing who is online.
- **Moderation:** every action needs an audit entry in the same write, or the database refuses it. Staff cannot read private messages, birth dates or call signals.
- **Stories, snaps:** stored in the database with an end time that the rules enforce, and deleted by the maintenance job. Opening a snap deletes it first. A modified app or a screenshot can still keep a copy.
- **Live videos** (`services/live.ts`): the host's phone sends the video to each viewer through the relay, one connection each. That needs no server, but limits a live video to 6 viewers. The host passes on the chat, so viewers don't learn each other's address either.
- **Search** looks through `directory`, which holds only names and usernames of people who allow it.
- **App updates** (`services/update.ts`): every publish also puts the website in one file under `/app/`. The Android app compares version numbers, checks the file's checksum, and restarts into it. If the new version doesn't report within 20 seconds that it started, the phone goes back to the one inside its APK and never tries that version again. `frontend/app-release.json` says which APK a version needs at least.
- **Phone notifications** (`push/worker.mjs`): the app asks a Cloudflare Worker, which checks the login and looks up in the database that the event really happened before it sends anything. The worker holds a Firebase key, because sending needs one.
- **Known limits of the free plan:** profile photos are stored small inside the profile, and a banned person can try again with a new email address.

## Design system

Colors live in `frontend/src/styles/tokens.css`, and `tokens.test.ts` fails if text contrast drops below WCAG AA. Glass has three levels, chosen in `utils/appearance.ts`:

| Level | When | What |
| --- | --- | --- |
| full | most devices | blur; plus edge refraction in Chromium browsers |
| lite | 4 or fewer CPU threads, or 3 GB memory or less | smaller blur, still background |
| solid | Reduce transparency, in the app or the device | opaque surfaces |

Use the `glass` class by default. `LensSurface` (refraction) costs more, so keep it for surfaces that float over moving content.
