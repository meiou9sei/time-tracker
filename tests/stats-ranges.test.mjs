// Stats ranges: a single day, and custom start/end dates.
const store = new Map(); globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }
Date = class extends Date { constructor(...a) { if (a.length) super(...a); else super(2026, 11, 15, 14, 10, 0) } static now() { return new Date(2026, 11, 15, 14, 10, 0).getTime() } }   // 15 Dec 2026, 14:10
const S = await import('../src/utils/stats.js'), C = await import('../src/utils/categories.js'), T = await import('../src/utils/time.js')
const { emptyDay } = await import('../src/utils/storage.js')
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const genres = C.sortGenres(C.DEFAULT_GENRES), lookup = C.buildLookup(genres)

// ---- ranges
const d1 = S.rangeFor('day', '2026-12-14', {}, '')
ok('Day: one date, labelled with the weekday', d1.start === '2026-12-14' && d1.end === '2026-12-14' && /^Mon, Dec 14, 2026$/.test(d1.label), d1.label)
const c1 = S.rangeFor('custom', '', {}, '', { start: '2026-11-03', end: '2026-12-14' })
ok('Custom: your start and end, labelled once with the year', c1.start === '2026-11-03' && c1.end === '2026-12-14' && c1.label === 'Nov 3 – Dec 14, 2026', c1.label)
ok('Custom: start and end given the wrong way round are put in order', S.rangeFor('custom', '', {}, '', { start: '2026-12-14', end: '2026-11-03' }).start === '2026-11-03')
ok('Custom across years shows both years; a single day shows as a day', S.rangeFor('custom', '', {}, '', { start: '2025-12-20', end: '2026-01-05' }).label === 'Dec 20, 2025 – Jan 5, 2026' && /Dec 14, 2026/.test(S.rangeFor('custom', '', {}, '', { start: '2026-12-14', end: '2026-12-14' }).label))
ok('stepping a day goes across month and year edges', S.shiftAnchor('day', '2026-12-31', 1) === '2027-01-01' && S.shiftAnchor('day', '2026-03-01', -1) === '2026-02-28')

// ---- the period before
ok('previous of a day is the day before', S.prevRange('day', d1, '2026-12-14', {}).start === '2026-12-13')
const pc = S.prevRange('custom', c1, '', {})
ok('previous of a custom range is the same number of days just before it', pc.end === '2026-11-02' && pc.start === '2026-09-22' && T.dateRange(pc.start, pc.end).length === T.dateRange(c1.start, c1.end).length, `${pc.start}..${pc.end}`)
ok('previous of a month is the month before; "All" has none', S.prevRange('month', S.rangeFor('month', '2026-12-10', {}), '2026-12-10', {}).start === '2026-11-01' && S.prevRange('all', {}, '', {}) === null)

// ---- what one bar stands for
const kind = (n, mode = 'custom') => { const r = S.rangeFor(mode, '2026-12-15', {}, '', { start: '2026-01-01', end: T.addDays('2026-01-01', n - 1) }); return S.kindFor(mode, r) }
ok('Day → hours', S.kindFor('day', d1) === 'hour')
ok('Custom: up to ~2 months → days, up to ~13 months → weeks, then months, then years', kind(10) === 'day' && kind(62) === 'day' && kind(63) === 'week' && kind(400) === 'week' && kind(401) === 'month' && kind(1500) === 'year', [10, 62, 63, 400, 401, 1500].map(kind).join())
ok('existing modes keep their bars: week/month → days, year → months', S.kindFor('week', S.rangeFor('week', '2026-12-15', {})) === 'day' && S.kindFor('month', S.rangeFor('month', '2026-12-15', {})) === 'day' && S.kindFor('year', S.rangeFor('year', '2026-12-15', {})) === 'month')
ok('chart titles read well', S.chartTitle('hour') === 'Time logged in each hour of the day' && S.chartTitle('week') === 'Hours per week')
const hb = S.bucketsFor('day', d1)
ok('Day: 24 hourly bars, each owning its two half-hours', hb.length === 24 && hb[0].slots.join() === '0,1' && hb[23].slots.join() === '46,47' && hb[5].label === '5')
const wk = S.bucketsFor('custom', S.rangeFor('custom', '', {}, '', { start: '2026-09-01', end: '2026-12-14' }))
ok('Custom weekly bars start on Mondays, and every day lands in exactly one bar', wk.every(b => T.parseISO(b.key).getDay() === 1) && wk.flatMap(b => b.dates).length === T.dateRange('2026-09-01', '2026-12-14').length && new Set(wk.flatMap(b => b.dates)).size === T.dateRange('2026-09-01', '2026-12-14').length)
ok('Custom daily bars are labelled month/day', S.bucketsFor('custom', S.rangeFor('custom', '', {}, '', { start: '2026-12-10', end: '2026-12-14' }))[0].label === '12/10')

// ---- the numbers
const mkDay = o => { const d = emptyDay(); Object.entries(o.slots || {}).forEach(([i, id]) => (d.slots[i] = id)); if (o.happiness) d.happiness = o.happiness; return d }
const days = { '2026-12-14': mkDay({ slots: { 20: '4.2', 21: '4.2', 22: '4.2', 40: '8.1' }, happiness: '8' }), '2026-12-13': mkDay({ slots: { 0: '8.1', 1: '8.1' }, happiness: '4' }) }
const run = (mode, range, level = 'genre') => S.aggregate({ genres, lookup, days, buckets: S.bucketsFor(mode, range), level, floor: '2026-12-01' })
const a = run('day', d1)
ok('Day: counts only that day', a.tracked === 4 && a.daysLogged === 1 && a.series.length === 2)
ok('Day: the right hours light up (slots 20–21 are the 10:00 hour, slot 22 the 11:00 hour, slot 40 the 20:00 hour)', a.buckets[10].total === 2 && a.buckets[11].total === 1 && a.buckets[20].total === 1 && a.buckets.reduce((x, b) => x + b.total, 0) === 4, a.buckets.map(b => b.total).join(''))
ok('Day: "not logged" is for that one day (48 − 4), not multiplied by the 24 hourly bars', a.unlogged === 44, a.unlogged)
ok('Day: happiness is the day\'s value', a.avgHappy === 8)
const two = S.rangeFor('custom', '', {}, '', { start: '2026-12-13', end: '2026-12-14' })
const b = run('custom', two)
ok('Custom: totals add up across the days (and happiness averages them)', b.tracked === 6 && b.daysLogged === 2 && b.avgHappy === 6, `${b.tracked} ${b.daysLogged} ${b.avgHappy}`)
ok('Custom: "not logged" counts each day once (2 × 48 − 6 = 90)', b.unlogged === 90, b.unlogged)
ok('Day and Custom on the same single day agree', run('custom', S.rangeFor('custom', '', {}, '', { start: '2026-12-14', end: '2026-12-14' })).tracked === a.tracked)
const none = S.aggregate({ genres, lookup, days: {}, buckets: S.bucketsFor('day', d1), level: 'category', floor: '' })
ok('a day with no data: nothing tracked, no crash', none.tracked === 0 && none.series.length === 0 && none.buckets.length === 24)
process.exit(fails ? 1 : 0)
