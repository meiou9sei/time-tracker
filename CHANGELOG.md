# Changelog

Newest first. Put a line `Subject: …` under Unreleased to choose the commit's first line. **Unreleased** = changes made since the last `npm run pack`. When you pack, those entries move into a
"Packed <date>" section and become the suggested git commit message (see README → "Moving changes between Macs").

## Unreleased

(nothing yet)

## Packed 2026-12-31 01:33 — Dawn 1.13

- Added: a target can have a **starting number** (e.g. 250 lessons already done, target 700). Progress counts from there, the bar runs from 0 to the target (so 250 of 700 starts about a third full), and the even-pace marker is measured from your starting number. A checkbox (shown once you set a starting number) makes the bar start at that number instead of 0.
- Added: **Archive** for Goals targets (in the target's editor) and for day-by-day columns (select the column, then Archive). They move into collapsed "Archived targets" / "Archived columns" lists with the date and a Restore button; nothing is deleted, so a column's entries come back with it.

## Packed 2026-12-31 01:19 — Dawn 1.12

- Added: reorder on the Goals page. A checklist's ✎ editor and a target's editor have ↑ ↓ buttons, and a selected table column has ◀ ▶ to move it left or right.
- Added: text columns on the Goals page can be **opened wide**: click a text column's name to widen that one column right in the table so you can read (and edit) the notes in place, click it again to shrink it. Any number of columns can be open at once.

## Packed 2026-12-30 23:33 — Dawn 1.11

- Added: Yes/No cells take **x** for No, **o** for Yes and **-** for neutral (purple), on top of y / n / m / 1 / 0 / 2 (the - is ignored on a field whose neutral option is off).
- Added: clicking away from a cell note you've typed in now **asks** whether to save it (OK) or discard the changes (Cancel); an unchanged note just closes. Esc and the Cancel button still discard right away.
- Changed: if you scroll away from the cell you're typing in, it no longer snaps back when you type again; the editor **floats** on screen (with the day and column named above it) until you scroll back. The category list floats near the top too.
- Added: **Backfill** has a 💬 Note button for the slot at the fill point (shows the note once it has one), the same note as a Grid cell note.
- Added: fields can move between the time grid and the Goals page again, both ways: a "move a time-grid field here…" list under the table, "Move back to the time grid" on a selected column, and a Time grid / Goals page switch in Settings → Day fields.

## Packed 2026-12-30 22:51 — Dawn 1.10

- Changed: the Goals sample preview now uses made-up, generic goals (fitness, languages, cooking, trips…) instead of anything from a real list.
- Changed: the app no longer ships any pre-filled checklists, and the starter columns are generic; the Goals page starts empty.
- Added: real **Targets** on the Goals page (right of the table). ＋ Add a target, pick a Yes/No column (counts yes days) or a number column (adds it up), a start and end date and a target number; the card shows a progress bar, an even-pace marker and whether you're ahead or behind. They can be tinted, and they sync and back up with your checklists.
- Fixed: in the Goals table the dates no longer show up beside the column names when you scroll down; the corner above the dates stays put and solid.
- Fixed: Goals table column names were cut off (each header covered its neighbor's name) and the longest ran off the top; headers are taller and names no longer get clipped. The example Targets now sit in a scrollable column to the right of the table (below it on a narrow screen) so you can see both.
- Added: the Goals sample preview now shows example **Targets** (a column measured between a start and end date, with a progress bar and ahead/behind pace), just to look at; nothing is saved.
- Added: Goals checklists and table columns can be **tinted** a color (7 to pick from) so you can sort goals by type.
- Added: Goals checklists can be **archived** (✎ → Archive). They move out of the list into a collapsed "Archived" section that shows the date you archived them, so at the end of the year you can tidy last year's lists away without renaming anything; Restore brings one back.
- Fixed: the Goals tab no longer crashes ("Something went wrong") if goals were saved by the earlier preview version of it; old counts, numbers and habits are dropped, and checklists are kept.
- Added: a **Goals** tab. Checklists for your goals (tick items off, add a date for a countdown, tint, archive), a day-by-day table below (dates down the left, one narrow column per goal with its name written at an angle) made of Yes/No, number or text columns that live on the Goals page, and Targets on the right. It starts empty (nothing pre-filled), "Add some starter columns" adds a few generic ones, and "Preview with sample data" shows pretend progress without touching your real data. Checklists and targets sync between devices and are in the backup file.

## Packed 2026-12-14 17:38 — Dawn 1.9

Subject: Sheets-style Ctrl+arrows, dot-free categories, sign-in reminder, Backfill fills ahead

- Added: Backfill can fill right now and ahead: the half-hour you're in and every later slot today are no longer locked. When you're caught up, the fill point rests on the current slot, and it skips over slots you've already filled ahead. Slots that haven't happened yet never count as "unfilled". › goes up to 23:30 today (tomorrow stays locked), and you can tap any slot on the day strip.
- Added: a bright warning bar at the very top when you're not signed in ("Your data is only saved on this device and is not syncing"), with a Sign in button that opens Settings → Data & history. The ✕ hides it until you next open the app (or sign out again). Settings → General → Sign-in reminder switches it off.
- Added: the dot is optional when typing a category: 42 means 4.2, 81 means 8.1. It works in the Grid's category list (the match goes first, so Enter or Tab fills it, and Done on a phone keyboard too) and in Backfill's type-a-number box. If a shorthand could mean two categories (like 111 for 1.11 or 11.1), it isn't guessed; type the dot.
- Changed: in the Grid, Ctrl+arrow (⌘+arrow on a Mac) now jumps like Google Sheets: to the end of a run of filled cells, or to the next filled cell, instead of always going to the edge of the month. Ctrl+Shift+arrow selects along the way.

## Packed 2026-12-05 20:16 — Dawn 1.8

Subject: Home-screen icon and iOS app tags

- Added: a proper home-screen icon (PNG, 180px) and iOS web-app tags, so "Add to Home Screen" on an iPhone shows the colored-squares icon and opens it as an app. Delete the old shortcut and add it again to pick it up.

## Packed 2026-12-05 19:30 — Dawn 1.7

Subject: Settings rename, Changelog tab, phone keyboard fixes, macOS-style release names

- Changed: release names now work like macOS: a name for each major version and a plain number for every release after it. Everything so far is **Dawn 1.x** (the earlier releases were renumbered Dawn 1.0 to 1.6). The next one will be Dawn 1.7.
- Fixed: on a phone, the category list no longer ends up hidden behind the keyboard. It now sits just above it, and the page scrolls so the cell you're typing in stays in view.
- Fixed: on a phone, typing a category like 3.5 and pressing the keyboard's Done now fills it in (it used to leave 3.5 sitting in the list). The keyboard's Enter key shows as "Done" too.
- Added: Settings → Changelog lists what changed in every release (newest first, the current one open). It's rebuilt from CHANGELOG.md each time you pack.
- Changed: the "Setup" tab is now called "Settings", everywhere.

## Packed 2026-12-04 12:30 — Dawn 1.6

Subject: Release names (time words), shown in Settings and the commit message

- Added: every release now has a name from a list of time words (1 Almanac, 2 Bell, 3 Calends, 4 Dusk, 5 Epoch, 6 Fortnight, 7 Gnomon, …). `npm run pack` picks the next one, puts it in the commit message and the changelog heading; the app shows it in Settings → General → About and when you hover the title.

## Packed 2026-12-04 12:25 — Dawn 1.5

Subject: Year habits heatmap, Shift+Tab fix in the Grid

- Fixed: in the Grid, typing a category in a time slot and pressing Shift+Tab now fills it and moves to the cell on the left (it used to move right).
- Added: Year tab → **Habits**: your day fields (yes/no, numbers, text) as calendar heatmaps, one strip per field with a square per day (weeks across, Monday to Sunday down). Yes/no is green/red/purple (respecting "flip"), numbers use their red→green gradient or shade the accent by size, text is green when filled in. Hover or tap a square to read it, and open it in the Grid. A picker narrows it to one field; "Time" switches back to the half-hour heatmap.

## Packed 2026-12-03 18:11 — Dawn 1.4

Subject: Search, Day/Custom stats, bottom tab bar, new styles, cell-level sync merge, tests and scoped styles

- Added: three more styles in Settings → General → Fun styles: Citrus (light with orange highlights), Ember (dark with red highlights) and NPR (white, NPR blue, red year and tabs, serif title).
- Changed: the screen tabs (Backfill, Grid, Year, Stats, …) now sit in a bar along the bottom, like sheet tabs in Google Sheets
- Added: Stats can show a single **Day** (step with ‹ ›, or pick the date; the chart shows time logged in each hour) and a **Custom** range with your own start and end dates plus quick "last 7 / 30 / 90 days" buttons. The chart groups by day, week, month or year to fit the length of the range. Recap, When and Table all follow the range, and Recap compares a custom range with the same-length period just before it.
- Added: fun styles (Settings → General → Fun styles): Terminal, Sunset, Ocean, Forest, Candy, Paper, Synthwave and Blueprint. Each changes the colors, and some the font and corner roundness (Terminal and Blueprint are monospace, Candy is rounded, Paper is serif). Dark, Light and System are unchanged. A test checks every style defines every color and keeps text readable.
- Added: Shift+N adds or edits the note on the selected Grid cell. It's on by default, with a switch in Settings → General (Note shortcut), because while it's on a capital N can't start typing in a cell. Alt+N / Shift+F2 / right-click always work.
- Added: Alt+N (Option+N on a Mac) adds or edits the note on the selected Grid cell. It's easier to reach than Shift+F2 (which needs Fn on a MacBook), and it's matched by physical key so it works on any keyboard layout. Right-click and the 💬 Note button still work.
- Changed: the stylesheet is split into one file per screen (src/styles/), each scoped under that screen's root class, so a rule written for one screen can't leak onto another; removed 14 rules for things that no longer exist; renamed two classes that were reused for unrelated things (`hl` in Recap and in Stats). Checked to style every element exactly as before. A test now keeps new rules scoped.
- Added: one search box for everything (Ctrl/⌘+K, or the 🔍 in the top bar): daily notes, cell notes, reflections, the scratchpad, and category names/descriptions. Every word must match; ↑ ↓ Enter to open; each result takes you to the right place.
- Added: Stats → "When": pick a genre or category and see a weekday × hour grid of when you usually do it (share of the time you logged at that hour), with the peak spelled out.
- Added: Year view filter: show only one genre or category in the heatmap (dropdown, or click a genre in the legend), with hours and share of the year. The saved image honours it.
- Fixed: two devices editing different slots of the same day no longer lose one of the edits. Sync now merges a day cell by cell (every edit is stamped), instead of letting one whole day win.
- Fixed: a device whose clock is wrong can no longer make its newer edits lose: stamps follow what the device has already seen from your other devices.
- Added: automatic tests live in the project now. `npm test` runs them (about 330 checks in a simulated browser); `npm run ship` runs them before deploying. Includes a regression test for each bug fixed in this round.
- Fixed: renumbering a category could crash (a variable name was reused); caught by the new tests before release.
- Changed: spelling is American everywhere (color, not colour).
- Added: an error screen. If a tab crashes, you now see "Something went wrong on this screen" (with Try again, Reload, Download a backup, and the technical details) instead of a blank page, and the other tabs keep working.
- Added: a "Daily notes" list in the Notes tab: every day that has a Notes entry, newest first, grouped by month, with search; tapping one opens that day in the Grid (on its Notes cell).
- Added: Year view's readout bar now also shows the hovered/tapped day's Notes text.
- Changed: "Notes" is now a built-in day field: you can rename and move it, but not delete it or change its type (it's added back if it was missing), so daily notes are always available.

## Packed 2026-12-01 00:38 — Dawn 1.3

Subject: Backfill fill-point moves, new field colors, Year notes on phones

- Changed: Year view on narrow screens (phones) no longer hides the month reflections and week notes. They sit to the right of the heatmap and you scroll sideways to reach them (replaces the old "Month reflections" list).
- Added: Backfill on desktop: ← / → move the fill point, and typing a category number (e.g. 8.1) then Enter fills the outlined slots with it and steps on. A line under the strip shows what you've typed and which category it matches. Tab / Shift+Tab also move the fill point; with a number typed, Tab fills and goes forward, Shift+Tab fills and goes back.
- Changed: Backfill on phones: the ‹ › arrows are now big round buttons fixed at the bottom right (within thumb reach, with the fill point's time between them); the small ones at the top are hidden there.
- Added: Backfill's fill point can now move anywhere in the last week with ‹ › arrows on the day strip (one half-hour at a time, rolling into the neighbouring day), or by tapping any cell, including ones already filled, so you can fix or add to slots before and after. Filling overwrites them, then steps on; "next unfilled" jumps back to the first gap; "same as before" copies the slot just before the fill point.
- Fixed: in the Backfill day strip, the "filling next" cell was filled solid blue; it's now just a blue border, so any color already in the cell stays visible.
- Fixed: with lots to backfill, the long list of every unfilled half-hour pushed the category buttons off the screen. The list is now tucked into a collapsed "All N unfilled slots" section below the buttons; the category picker sits right under the day strip.
- Added: Backfill now shows the day you're filling as a strip of colored cells, so you can see what's logged before and after the slots you're about to fill. On a phone it shows about 3 hours either side; on a wide screen it shows the whole day. The slots about to be filled are outlined, unfilled ones are dashed, and you can tap a dashed cell to start filling there.
- Added: in the Grid, selecting a cell (or a range) highlights its row's date/day headers and its column's time header, with an extra marker on the active cell's own, so you always know which date and time you're on. The tint is deliberately light; only the active cell's own headers are bold with a thin accent marker.
- Changed: the Grid toolbar button "Set…" is now just "Set".
- Fixed: Ctrl+C / Ctrl+X / Ctrl+V in the Grid didn't work in Firefox (it doesn't send clipboard events to a plain element). The Grid now hands the keystroke to a hidden text box, the way spreadsheets do, so it works in every browser.
- Fixed: the Grid toolbar had its own undo/redo buttons next to the ones in the top bar. Removed the duplicates; the top-bar ones work on every tab (Ctrl+Z / Ctrl+Y still work in the Grid).
- Fixed: in Settings → Day fields, the option checkboxes (and the min/max boxes) were stretched far from their labels; they now sit right next to them.
- Added: a green/red text field has a "Start from" date, so days before it (and days not yet happened) never turn red. It defaults to today when you switch the option on; "Color all days" clears it.
- Added: Text day fields have an option to turn the cell green when it has text and red when it's empty (empty future days stay uncolored). Set it per field in Settings → Day fields.
- Added: Yes/No fields have a third, purple "neutral" state (keys M or 2; cycle goes ✓ → ✗ → – → blank), and a per-field option to flip the colors (yes = red, no = green). Both are set in Settings → Day fields; neutral can be switched off per field.
- Added: Number fields can color their cells red → green by value (min and max you choose, with a "low is good" reverse option). Happiness is on by default for 1–10. Set it per field in Settings → Day fields.
- Added: optional descriptions for every genre and category (Settings → Categories). They show next to each category in the category picker and the Backfill buttons. New installs start with the definitions you wrote for 0.1–0.4, 8.3 and the genres; an existing setup gets them via a "Fill in my starter descriptions" button.

## Packed 2026-11-30 19:02 — Dawn 1.2

- Fixed: the Stats page crashed (blank screen) when there was no data, or when the current period had none. The chart-width helper now copes with a chart that isn't on screen yet.
- Fixed: `npm run release` now sets the upstream branch (`git push -u origin HEAD`), so a freshly re-linked folder can push.
- Added: this changelog. `npm run pack` prints a suggested commit message from the Unreleased entries and rolls them into a "Packed" section; `npm run release` with no message uses it automatically.

## Packed 2026-11-30 (email sign-in) — Dawn 1.1

- Added: sign in with email and password (plus create account, forgot password, and "Add email sign-in" for Google accounts).

## Packed 2026-11-30 (deploy setup) — Dawn 1.0

- Added: cloud sync with Firebase (Google sign-in; days, notes, categories, fields, reflections), GitHub Pages deploy under `/time-tracker/`, `npm run pack` / `npm run release`, `npm run lockfix`.
- Fixed: package-lock.json now points at the public npm registry instead of a private mirror.

## Earlier

- Time grid with spreadsheet-style editing, Backfill, Year view, Stats, Trends, Recap, Notes, cell notes, custom day fields, reflections, image export, edit history, start date, light/dark mode.
