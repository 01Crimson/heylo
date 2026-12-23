# Heylo

Random video calls between adults who share interests. The code lives on GitHub and the site runs on Firebase. Nothing has to run on your own computer.

**Status: test version.** Everything is built, but do not invite the public before the launch checklist below is done.

## Put it online

1. **Firebase project.** At <https://console.firebase.google.com> create a project named `heylo`.
2. **Web app.** Project settings > General > Your apps > `</>`. Tick **Also set up Firebase Hosting** and register. The site reads its settings by itself.
3. **Database.** Firestore > Create database, a location near your users, **production mode**. The rules publish themselves.
4. **Login.** Security > Authentication > Sign-in method: turn on Email/Password and Google.
5. **Publishing key.** Project settings > Service accounts > Generate new private key. In the GitHub repository: Settings > Secrets and variables > Actions > New repository secret, name `FIREBASE_SERVICE_ACCOUNT`, paste the whole file, then delete it. **Never upload that file or send it to anyone.**
6. **Video relay.** At <https://dash.cloudflare.com> open Realtime > TURN and create a TURN key. Save its ID as the secret `TURN_KEY_ID` and its API token as `TURN_KEY_TOKEN`. Then run Actions > **Maintenance** once. Until this is done, calls stay off on purpose: connecting without a relay would show strangers each other's IP address.
7. **Phone notifications (optional).** Still at Cloudflare: open Workers & Pages once, copy the **Account ID**, and save it as the secret `CLOUDFLARE_ACCOUNT_ID`. Under My Profile > API Tokens > Create Token, use the template **Edit Cloudflare Workers** and save the token as `CLOUDFLARE_API_TOKEN`. Then run Actions > **Phone notifications**. This puts a copy of the Firebase key, encrypted, in your Cloudflare account, because Firebase's free plan has no place for a server. Without this step everything works, but phones stay silent while Heylo is closed.
8. **Publish.** Actions > Test and publish > Run workflow. After that, every change on `main` is tested and published by itself.

## Run it

- **First administrator:** sign up in Heylo, then Actions > Make administrator > enter your username. After that: Heylo > Settings > Moderation.
- **Maintenance** runs every 6 hours. It renews the relay passwords and deletes old data. GitHub pauses scheduled jobs after 60 days without any change to the code; if calls stop working, open Actions > Maintenance and enable it again.
- **Updating the phone apps:** nothing to do. Whenever the website is published, the Android app fetches the new version when it is opened, or within about ten minutes while it is open, and restarts itself. Someone in a call is not interrupted. Only changes to the phone part (new permissions, new plugins) need a new APK: run Actions > Android app, then raise `needsApk` in `frontend/app-release.json` to that build number. Older apps then show an update screen that can't be skipped.
- **Android test app:** Actions > Android app > Run workflow, then share <https://github.com/01Crimson/heylo/releases/latest/download/Heylo.apk>. Every build has a higher number and the same key, so it installs as an update. The run checks that on a virtual phone. (The very first APK had another internal name. Uninstall it by hand.)
- **iPhone app:** the project is in `frontend/ios`. Building it needs a Mac with Xcode and an Apple developer account: `npm run build && npx cap sync ios && npx cap open ios`.

## Launch checklist

- [ ] A real age check. Today people only type their birth date.
- [ ] A lawyer's review of the terms, privacy policy and guidelines, and of the law on adult stranger video in each country.
- [ ] Moderators who answer reports every day.
- [ ] Tests on real phones: camera switching, notches, speaker sound, mobile data, battery.
- [ ] Firebase's paid plan if you expect real traffic. The free plan stops at 50,000 database reads a day.
- [ ] Remove `X-Robots-Tag` from `firebase.json` so search engines can find the site.

## Work on it locally (optional)

Needs Node.js 22.22.2+ or 24.15+, and Java 25 for the test database.

```powershell
cd frontend
npm ci
npm run check                                  # lint, types, tests, build
$env:FIREBASE_SITE="https://YOUR-PROJECT-ID.web.app"; npm run dev
```

More: [Architecture](docs/ARCHITECTURE.md)
