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

## Notes for working on this code

- All cell edits go through `applyCells` in `App.jsx` (undo history, edit log, cloud queue all hang off it).
- Anything that adds a new synced piece of state must stamp it with `touchMeta('<section>')` and be handled in `applyRemoteMeta`.
- When adding a keybinding, add it to `src/utils/shortcuts.js` so it shows in Setup.
