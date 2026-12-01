# Time Tracker

Log your day in 30-minute slots. React 18 + Vite; data is kept on the device (localStorage) and, once signed in, mirrored to Firebase (Firestore) so your phone and desktop share it. In-app shortcuts are listed in **Setup → Shortcuts**.

```bash
npm install
npm run dev      # http://localhost:5173/time-tracker/  (the /time-tracker/ path is the GitHub Pages base)
npm run build    # outputs dist/
npm run ship     # build + publish dist/ to the gh-pages branch  → https://meiou9sei.github.io/time-tracker/
```

## Cloud sync (Firebase project `timetracker-a1208`)

- Sign in under **Setup → Data & history → Cloud sync** (Google). Sign-in only works on `localhost` and on the Pages address (Firebase → Authentication → Settings → Authorized domains must list `meiou9sei.github.io`).
- Data lives at `timetracker/{uid}/months/{YYYY-MM}` (one doc per month holding that month's days) and `timetracker/{uid}/meta/main` (categories, fields, reflections, scratchpad). Each day carries `_u` (last edit time); on a conflict the newer edit wins, per day.
- Firestore security rule (Firebase console → Firestore → Rules):

  ```
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /timetracker/{uid}/{document=**} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
  ```

- The sync logic is in `src/utils/syncCore.js` (no Firebase imports, testable); `src/sync.js` binds it to Firebase and is loaded lazily after first paint.

## First deploy

1. Create an empty **public** repo `time-tracker` under `meiou9sei` on GitHub (free Pages needs a public repo).
2. In this folder:
   ```bash
   git init && git add . && git commit -m "Time tracker"
   git branch -M main
   git remote add origin https://github.com/meiou9sei/time-tracker.git
   git push -u origin main
   npm run ship
   ```
3. Repo → Settings → Pages → Source: **Deploy from a branch** → branch `gh-pages`, folder `/ (root)` → Save.
4. Open `https://meiou9sei.github.io/time-tracker/`.

Later updates: `npm run ship` (and `git push` if you want the source on GitHub too).

## Before you commit or copy the project

`package-lock.json` records the download address of every package. On a work machine that can be a private mirror
(e.g. `npm.apple.com`), which other machines can't reach (`EALLOWREMOTE`). After any `npm install` on such a machine, run

```bash
npm run lockfix     # rewrites the links to the public registry (same files, same hashes)
```

## Moving changes between Macs (work Mac can't reach GitHub)

1. Work Mac: `npm run pack` → creates `../time-tracker.zip` (lockfile fixed; no node_modules/dist/.git).
   It also prints a suggested **commit message** built from `CHANGELOG.md` (the "Unreleased" entries) and saves it
   in the zip as `.commit-msg`.
2. Send the zip to the personal Mac.
3. Personal Mac: `unzip -o time-tracker.zip -d ~/Code && cd ~/Code/camerons-hw-time-tracker && npm run release`
   (installs packages, commits with that message, pushes, and publishes with `npm run ship`;
   `npm run release -- "my own message"` overrides it).

**Changelog:** every change gets a line under "Unreleased" in `CHANGELOG.md`. `npm run pack` rolls those lines into a
"Packed <date>" section, so "Unreleased" always means *changes since the last zip*.

Files deleted on the work Mac aren't removed by `unzip -o`; delete them by hand on the personal Mac.

## Notes for working on this code

- All cell edits go through `applyCells` in `App.jsx` (undo history, edit log, cloud queue all hang off it).
- Anything that adds a new synced piece of state must stamp it with `touchMeta('<section>')` and be handled in `applyRemoteMeta`.
- When adding a keybinding, add it to `src/utils/shortcuts.js` so it shows in Setup.
