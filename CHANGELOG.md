# Changelog

Newest first. Put a line `Subject: …` under Unreleased to choose the commit's first line. **Unreleased** = changes made since the last `npm run pack`. When you pack, those entries move into a
"Packed <date>" section and become the suggested git commit message (see README → "Moving changes between Macs").

## Unreleased

(nothing yet)

## Packed 2026-12-01 00:38

Subject: Backfill fill-point moves, new field colours, Year notes on phones

- Changed: Year view on narrow screens (phones) no longer hides the month reflections and week notes. They sit to the right of the heatmap and you scroll sideways to reach them (replaces the old "Month reflections" list).
- Added: Backfill on desktop: ← / → move the fill point, and typing a category number (e.g. 8.1) then Enter fills the outlined slots with it and steps on. A line under the strip shows what you've typed and which category it matches. Tab / Shift+Tab also move the fill point; with a number typed, Tab fills and goes forward, Shift+Tab fills and goes back.
- Changed: Backfill on phones: the ‹ › arrows are now big round buttons fixed at the bottom right (within thumb reach, with the fill point's time between them); the small ones at the top are hidden there.
- Added: Backfill's fill point can now move anywhere in the last week with ‹ › arrows on the day strip (one half-hour at a time, rolling into the neighbouring day), or by tapping any cell, including ones already filled, so you can fix or add to slots before and after. Filling overwrites them, then steps on; "next unfilled" jumps back to the first gap; "same as before" copies the slot just before the fill point.
- Fixed: in the Backfill day strip, the "filling next" cell was filled solid blue; it's now just a blue border, so any colour already in the cell stays visible.
- Fixed: with lots to backfill, the long list of every unfilled half-hour pushed the category buttons off the screen. The list is now tucked into a collapsed "All N unfilled slots" section below the buttons; the category picker sits right under the day strip.
- Added: Backfill now shows the day you're filling as a strip of coloured cells, so you can see what's logged before and after the slots you're about to fill. On a phone it shows about 3 hours either side; on a wide screen it shows the whole day. The slots about to be filled are outlined, unfilled ones are dashed, and you can tap a dashed cell to start filling there.
- Added: in the Grid, selecting a cell (or a range) highlights its row's date/day headers and its column's time header, with an extra marker on the active cell's own, so you always know which date and time you're on. The tint is deliberately light; only the active cell's own headers are bold with a thin accent marker.
- Changed: the Grid toolbar button "Set…" is now just "Set".
- Fixed: Ctrl+C / Ctrl+X / Ctrl+V in the Grid didn't work in Firefox (it doesn't send clipboard events to a plain element). The Grid now hands the keystroke to a hidden text box, the way spreadsheets do, so it works in every browser.
- Fixed: the Grid toolbar had its own undo/redo buttons next to the ones in the top bar. Removed the duplicates; the top-bar ones work on every tab (Ctrl+Z / Ctrl+Y still work in the Grid).
- Fixed: in Setup → Day fields, the option checkboxes (and the min/max boxes) were stretched far from their labels; they now sit right next to them.
- Added: a green/red text field has a "Start from" date, so days before it (and days not yet happened) never turn red. It defaults to today when you switch the option on; "Colour all days" clears it.
- Added: Text day fields have an option to turn the cell green when it has text and red when it's empty (empty future days stay uncoloured). Set it per field in Setup → Day fields.
- Added: Yes/No fields have a third, purple "neutral" state (keys M or 2; cycle goes ✓ → ✗ → – → blank), and a per-field option to flip the colours (yes = red, no = green). Both are set in Setup → Day fields; neutral can be switched off per field.
- Added: Number fields can colour their cells red → green by value (min and max you choose, with a "low is good" reverse option). Happiness is on by default for 1–10. Set it per field in Setup → Day fields.
- Added: optional descriptions for every genre and category (Setup → Categories). They show next to each category in the category picker and the Backfill buttons. New installs start with the definitions you wrote for 0.1–0.4, 8.3 and the genres; an existing setup gets them via a "Fill in my starter descriptions" button.

## Packed 2026-11-30 19:02

- Fixed: the Stats page crashed (blank screen) when there was no data, or when the current period had none. The chart-width helper now copes with a chart that isn't on screen yet.
- Fixed: `npm run release` now sets the upstream branch (`git push -u origin HEAD`), so a freshly re-linked folder can push.
- Added: this changelog. `npm run pack` prints a suggested commit message from the Unreleased entries and rolls them into a "Packed" section; `npm run release` with no message uses it automatically.

## Packed 2026-11-30 (email sign-in)

- Added: sign in with email and password (plus create account, forgot password, and "Add email sign-in" for Google accounts).

## Packed 2026-11-30 (deploy setup)

- Added: cloud sync with Firebase (Google sign-in; days, notes, categories, fields, reflections), GitHub Pages deploy under `/time-tracker/`, `npm run pack` / `npm run release`, `npm run lockfix`.
- Fixed: package-lock.json now points at the public npm registry instead of a private mirror.

## Earlier

- Time grid with spreadsheet-style editing, Backfill, Year view, Stats, Trends, Recap, Notes, cell notes, custom day fields, reflections, image export, edit history, start date, light/dark mode.
