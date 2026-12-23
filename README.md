# Heylo

Random video calls between adults who share interests. The code lives on GitHub and the site runs on Firebase. Nothing has to run on your own computer.

**Status: Phase 3 of 12.** Accounts and profiles work. There is no matching or calling yet. Do not invite real users until the safety features of Phase 9 work.

## Put it online

1. **Firebase project.** At <https://console.firebase.google.com> create a project named `heylo`.
2. **Web app.** Project settings > General > Your apps > `</>`. Tick **Also set up Firebase Hosting**, register, and skip the commands it shows. The site reads its settings by itself, so there is no config to copy.
3. **Database.** Firestore > Create database, a location near your users (for example `asia-southeast1`), **production mode**.
4. **Login.** Security > Authentication > Sign-in method: turn on Email/Password and Google. The database rules publish themselves with the site.
5. **Publishing key.** Project settings > Service accounts > Generate new private key. Open the downloaded file in Notepad and copy all of it. In the GitHub repository: Settings > Secrets and variables > Actions > New repository secret, name `FIREBASE_SERVICE_ACCOUNT`, paste, save. Then delete the downloaded file. **Never upload that file or send it to anyone.**
6. **Publish.** GitHub > Actions > Test and publish > Run workflow. The site appears at `https://YOUR-PROJECT-ID.web.app`.

After that, every change on the `main` branch is tested and published automatically.

## Work on it locally (optional)

Needs Node.js 22.22.2+ or 24.15+.

```powershell
cd frontend
npm ci
$env:FIREBASE_SITE="https://YOUR-PROJECT-ID.web.app"
npm run dev
```

`npm run check` runs lint, types, tests and the build. `/design` shows every component in development.

More: [Architecture](docs/ARCHITECTURE.md)
