// Plain-logic checks: edit history, categories, stats ranges, colors, yes/no, CSV, cell notes.
// (localStorage is faked because a few helpers read it.)
const store = new Map(); globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }
const H = await import('../src/utils/history.js'), C = await import('../src/utils/categories.js'), S = await import('../src/utils/stats.js')
const Cells = await import('../src/utils/cells.js'), G = await import('../src/utils/gradient.js'), Csv = await import('../src/utils/csv.js')
const { emptyDay } = await import('../src/utils/storage.js'), T = await import('../src/utils/time.js'), R = await import('../src/utils/reflect.js')
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const rec = (date, col, o, n) => [{ date, col, old: o, new: n }]

// ---- edit history
{ let t = Date.now() - 600000, log = []
  log = H.addEntry(log, rec('d', 'weight', '', '1'), null, t); log = H.addEntry(log, rec('d', 'weight', '1', '16'), null, t + 2000); log = H.addEntry(log, rec('d', 'weight', '16', '163'), null, t + 4000)
  ok('typing into one cell is one history entry', log.length === 1 && log[0].ch[0].old === '' && log[0].ch[0].new === '163')
  log = H.addEntry(log, rec('d', 0, '', '8.1'), null, t + 5000); log = H.addEntry(log, rec('d', 0, '8.1', '1.1'), null, t + 60000)
  ok('a different cell, or the same cell a minute later, is a new entry', log.length === 3)
  ok('typed then erased within seconds leaves no entry', H.addEntry(H.addEntry([], rec('d', 5, '', 'x'), null, t), rec('d', 5, 'x', ''), null, t + 1000).length === 0)
  log[2].undone = true; log[1].undone = true
  ok('undone entries are the tail; undo/redo indices follow', H.undoIndex(log) === 0 && H.redoIndex(log) === 1)
  ok('a new edit discards what could have been redone', H.addEntry(log, rec('d2', 1, '', '2.1'), null, t + 90000).filter(e => e.undone).length === 0)
  let big = []; for (let i = 0; i < 200; i++) big = H.addEntry(big, rec('d' + i, 0, '', 'a'), null, Date.now() + i * 10000)
  ok('history is capped at 150 entries', big.length === 150)
  ok('entries older than 30 days are dropped', H.trimLog([{ id: 'o', t: Date.now() - 40 * 86400000, ch: rec('d', 0, '', 'a') }]).length === 0)
  const huge = [1, 2].map(i => ({ id: 'h' + i, t: Date.now(), ch: Array.from({ length: 3000 }, (_, k) => ({ date: 'd' + i, col: k, old: '', new: 'x' })) }))
  ok('very large batches are trimmed to the cell cap, keeping the newest', H.trimLog(huge).length === 1)
  const e = { t: Date.now(), ch: [...Array.from({ length: 6 }, (_, i) => ({ date: '2026-11-30', col: 26 + i, old: '', new: '8.1' })), { date: '2026-11-30', col: 'weight', old: '', new: '163.5' }, { date: '2026-11-30', col: 'gym', old: '', new: 'y' }, { date: '2026-11-30', col: '#4', old: '', new: 'x' }] }
  const d = H.describe(e, [{ id: 'weight', name: 'Weight (lb)', type: 'number' }, { id: 'gym', name: 'Gym', type: 'yesno' }])
  ok('history entries read well', d.what === '6 slots → 8.1 · Weight (lb): 163.5 · Gym: ✓ · 1 cell note', d.what) }

// ---- categories
{ const g = C.sortGenres(C.DEFAULT_GENRES), by = id => { for (const x of g) { if (x.id === id) return x; for (const s of x.subs) if (s.id === id) return s } }
  ok('genres sort by number, 0 first', g.map(x => x.id).join() === '0,1,2,3,4,6,8')
  let r = C.renumberGenre(g, '3', '5'); ok('renumbering a genre carries its categories', r.map['3.1'] === '5.1' && r.genres.map(x => x.id).join() === '0,1,2,4,5,6,8')
  r = C.renumberGenre(g, '3', '4'); ok('using a taken genre number swaps the two', r.swap && r.map['3.1'] === '4.1' && r.map['4.1'] === '3.1')
  r = C.renumberSub(g, '3', '3.2', '9'); ok('renumbering a category', r.map['3.2'] === '3.9' && r.genres.find(x => x.id === '3').subs.at(-1).id === '3.9')
  ok('bad numbers are refused', C.renumberGenre(g, '3', 'x').error && C.renumberGenre(g, '3', '3').noop)
  ok('descriptions survive renumbering', C.renumberGenre(g, '0', '9').genres.find(x => x.id === '9').subs.find(s => s.id === '9.2').desc === by('0.2').desc)
  ok('new installs start with your own descriptions', by('0.2').desc === 'Emotionally sad times, or depressed' && by('1').desc === 'My creative endeavours')
  const old = g.map(x => ({ id: x.id, name: x.name, color: x.color, subs: x.subs.map(s => ({ id: s.id, name: s.name })) })); old.find(x => x.id === '0').subs.find(s => s.id === '0.1').name = 'Doomscrolling'
  const f = C.fillStarterDescriptions(old)
  ok('"fill starter descriptions" fills matches, skips renamed ones, never overwrites, and is idempotent', f.added === 11 && !f.genres.find(x => x.id === '0').subs.find(s => s.id === '0.1').desc && C.fillStarterDescriptions(f.genres).added === 0)
  const used = []; let gs = [...g]; for (let i = 0; i < 6; i++) { const col = C.pickNewColor(gs); used.push(col); gs = [...gs, { id: String(20 + i), color: col, subs: [] }] }
  ok('new genres take distinct palette colors first (yellow, green, cyan, …)', used.slice(0, 3).join() === '#fffb00,#00f900,#00fdff', used.join()) }

// ---- stats ranges and "not logged" counting
{ const g = C.sortGenres(C.DEFAULT_GENRES), lookup = C.buildLookup(g), days = {}
  for (const d of ['2026-10-01', '2026-10-02']) { const e = emptyDay(); e.slots[0] = '8.1'; days[d] = e }
  const run = (floor, start) => { const r = S.rangeFor('year', '2026-06-01', days, start); return S.aggregate({ genres: g, lookup, days, buckets: S.bucketsFor('year', r), level: 'genre', floor }).unlogged / 2 }
  ok('"not logged" counts only from the floor (first logged day or start date)', run('') > 7000 && run('2026-10-01') < run('') / 3 && run('2026-11-01') < run('2026-10-01'))
  ok('a year with no data opens on its first day; a start date inside it is used', S.anchorForYear(2029, days) === '2029-01-01' && S.anchorForYear(2027, days, '2027-03-01') === '2027-03-01')
  ok('"All time" starts at the earlier of the start date and the first data', S.rangeFor('all', '2026-06-01', days, '2026-09-15').start === '2026-09-15' && S.rangeFor('all', '2026-06-01', days, '').start === '2026-10-01')
  for (const mode of ['week', 'month', 'year', 'all']) { const r = S.rangeFor(mode, '2026-12-15', {}, ''); const a = S.aggregate({ genres: g, lookup, days: {}, buckets: S.bucketsFor(mode, r), level: 'category', floor: '' }); ok(`${mode}: stats on no data don't crash`, a.tracked === 0 && a.series.length === 0) }
  ok('week range runs Monday to Sunday across New Year', S.rangeFor('week', '2026-12-30', {}, '').label === 'Dec 28 – Jan 3')
  ok('weeks are keyed by their Monday', R.weekKey('2026-12-17') === 'w:2026-12-14' && R.monthKey('2026-12-17') === 'm:2026-12') }

// ---- colors, yes/no, fields, cell notes
{ const hap = { id: 'happiness', name: 'Happiness', type: 'number' }
  const hue = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round(h * 60) }
  const hh = v => G.gradientStyle(hap, v)
  ok('happiness is colored by default, 1 red … 10 green', G.gradientOf(hap).on && hue(hh(1).background) === 0 && hue(hh(10).background) === 120 && hue(hh(5.5).background) === 60)
  ok('values outside min/max are capped; blanks and text get no color', hue(hh(0).background) === 0 && hue(hh(99).background) === 120 && hh('') === undefined && hh('abc') === undefined)
  const w2 = { id: 'weight', type: 'number', gradient: { on: true, min: 150, max: 170, reverse: true } }
  ok('"low is good" flips the scale; other number fields default to off', hue(G.gradientStyle(w2, '150').background) === 120 && G.gradientStyle({ id: 'weight', type: 'number' }, '160') === undefined)
  const gym = { id: 'gym', type: 'yesno' }, cyc = (f, n) => { let v = '', o = []; for (let i = 0; i < n; i++) { v = Cells.nextYesNo(v, f); o.push(v || '·') } return o.join('') }
  ok('yes/no cycles ✓ → ✗ → – → blank, or skips – when neutral is off', cyc(gym, 5) === 'ynm·y' && cyc({ ...gym, neutral: false }, 4) === 'yn·y')
  ok('yes/no accepts typed and pasted words', ['y', 'Yes', '1'].every(x => Cells.normalizeValue(gym, x) === 'y') && ['n', 'no', '0'].every(x => Cells.normalizeValue(gym, x) === 'n') && ['m', 'Neutral', '2'].every(x => Cells.normalizeValue(gym, x) === 'm') && Cells.normalizeValue(gym, 'perhaps') === null)
  ok('number fields refuse non-numbers and accept commas', Cells.normalizeValue({ type: 'number' }, 'abc') === null && Cells.normalizeValue({ type: 'number' }, '1,234.5') === '1234.5')
  const t = { id: 'notes', type: 'text', fillColor: true, fillFrom: '2026-12-10' }
  ok('text fill: filled is green, empty red only from the start date and never in the future', G.textFillStyle(t, 'hi', '2026-12-01', '2026-12-15').background === '#1f9d55' && G.textFillStyle(t, '', '2026-12-01', '2026-12-15') === undefined && G.textFillStyle(t, '', '2026-12-12', '2026-12-15').background === '#c0392b' && G.textFillStyle(t, '', '2026-12-20', '2026-12-15') === undefined)
  ok('Notes is always a Text field and comes back if missing', Cells.withNotesField([{ id: 'x', type: 'number' }]).at(-1).id === 'notes' && Cells.withNotesField([{ id: 'notes', type: 'number' }])[0].type === 'text')
  let d = emptyDay(); d = Cells.setCell(d, '#12', 'climbed'); d = Cells.setCell(d, 12, '8.1')
  ok('cell notes live beside the slot and are removed cleanly', Cells.getCell(d, '#12') === 'climbed' && Cells.getCell(d, 12) === '8.1' && !('_c' in Cells.setCell(d, '#12', ''))) }

// ---- CSV
{ const fields = [...Cells.DEFAULT_FIELDS, { id: 'gym', name: 'Went to gym', type: 'yesno' }]
  const d = emptyDay(); d.slots[0] = '8.1'; d.happiness = '7'; d.weight = '163.5'; d.gym = 'm'; d.notes = 'ok, "fine"'
  const back = Csv.fromCSV(Csv.toCSV({ '2025-06-14': d }, fields), fields).days['2025-06-14']
  ok('CSV round-trips slots, numbers, yes/no (incl. neutral) and quoted text', back.slots[0] === '8.1' && back.weight === '163.5' && back.gym === 'm' && back.notes === 'ok, "fine"')
  const slots = Array.from({ length: 48 }, (_, i) => `${Math.floor(i / 2)}:${i % 2 ? '30' : '00'}`).join(',')
  const sheet = `,Date,Day,${slots},Happiness,Weight (lb),Calories,subs,goals,mo. habits,Notes:\n1.1 Youtube,2025/06/14,Saturday,${Array(48).fill('8.1').join(',')},6,,2000,977,yes,"3",did stuff\n`
  const r = Csv.fromCSV(sheet, Cells.DEFAULT_FIELDS), x = r.days['2025-06-14']
  ok('your original sheet layout imports (extra leading column, Notes: header)', x.slots[0] === '8.1' && x.happiness === '6' && x.subs === '977' && x.notes === 'did stuff')
  ok('unknown columns are offered as new fields with a guessed type', r.unmatched.map(u => u.name + ':' + u.type).join() === 'goals:yesno,mo. habits:number') }

process.exit(fails ? 1 : 0)
