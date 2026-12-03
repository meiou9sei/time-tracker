import { addDays, currentSlot, dateRange, parseISO, shortDate, toISO, today, SLOTS } from './time.js'

import { mondayOf } from './reflect.js'

export const MODES = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year'], ['all', 'All'], ['custom', 'Custom']]
const TOP_N = 8

const fullDate = iso => parseISO(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
const spanLabel = (start, end) => {
  const a = parseISO(start), b = parseISO(end), md = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  return a.getFullYear() === b.getFullYear() ? `${md(a)} – ${md(b)}, ${b.getFullYear()}` : `${md(a)}, ${a.getFullYear()} – ${md(b)}, ${b.getFullYear()}`
}

// `custom` is { start, end } (used by mode 'custom'; start and end may come in either order)
export function rangeFor(mode, anchor, days, startDate = '', custom = null) {
  const d = parseISO(anchor)
  if (mode === 'day') return { start: anchor, end: anchor, label: fullDate(anchor) }
  if (mode === 'custom' && custom?.start && custom?.end) {
    const [start, end] = custom.start <= custom.end ? [custom.start, custom.end] : [custom.end, custom.start]
    return { start, end, label: start === end ? fullDate(start) : spanLabel(start, end) }
  }
  if (mode === 'week') {
    const start = addDays(anchor, -((d.getDay() + 6) % 7))   // Monday
    const end = addDays(start, 6)
    return { start, end, label: `${shortDate(start)} – ${shortDate(end)}` }
  }
  if (mode === 'month') {
    return { start: toISO(new Date(d.getFullYear(), d.getMonth(), 1)), end: toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
      label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }
  }
  if (mode === 'year') return { start: `${d.getFullYear()}-01-01`, end: `${d.getFullYear()}-12-31`, label: String(d.getFullYear()) }
  const keys = Object.keys(days).sort()
  let start = keys[0] || today()
  if (startDate && startDate < start) start = startDate
  let end = keys[keys.length - 1] || today()
  if (end < start) end = start
  return { start, end, label: 'All time' }
}

export function shiftAnchor(mode, anchor, n) {
  const d = parseISO(anchor)
  if (mode === 'day') return addDays(anchor, n)
  if (mode === 'week') return addDays(anchor, 7 * n)
  if (mode === 'month') return toISO(new Date(d.getFullYear(), d.getMonth() + n, 1))
  return toISO(new Date(d.getFullYear() + n, 0, 1))
}

// The period just before `range`, to compare with (null when there isn't one, i.e. "All").
export function prevRange(mode, range, anchor, days, startDate = '') {
  if (mode === 'all') return null
  if (mode === 'day') return rangeFor('day', addDays(range.start, -1), days, startDate)
  if (mode === 'custom') {
    const len = dateRange(range.start, range.end).length, end = addDays(range.start, -1)
    return rangeFor('custom', end, days, startDate, { start: addDays(end, -(len - 1)), end })
  }
  return rangeFor(mode, shiftAnchor(mode, anchor, -1), days, startDate)
}

const monthName = key => new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, 1).toLocaleDateString('en-US', { month: 'short' })
const monthsIn = range => (+range.end.slice(0, 4) - +range.start.slice(0, 4)) * 12 + (+range.end.slice(5, 7) - +range.start.slice(5, 7)) + 1

// What one bar of the chart stands for: an hour (a single day), a day, a week, a month or a year.
export function kindFor(mode, range) {
  if (mode === 'day') return 'hour'
  if (mode === 'week' || mode === 'month') return 'day'
  if (mode === 'year') return 'month'
  const months = monthsIn(range)
  if (mode === 'all') return months > 36 ? 'year' : 'month'
  const n = dateRange(range.start, range.end).length                 // custom: pick by how long the range is
  return n <= 62 ? 'day' : n <= 400 ? 'week' : months > 36 ? 'year' : 'month'
}
export const chartTitle = kind => (kind === 'hour' ? 'Time logged in each hour of the day' : `Hours per ${kind}`)

export function bucketsFor(mode, range) {
  const kind = kindFor(mode, range)
  if (kind === 'hour') return Array.from({ length: 24 }, (_, h) => ({ key: 'h' + h, label: String(h), dates: [range.start], slots: [2 * h, 2 * h + 1] }))
  const ds = dateRange(range.start, range.end)
  const keyOf = d => (kind === 'day' ? d : kind === 'week' ? mondayOf(d) : kind === 'month' ? d.slice(0, 7) : d.slice(0, 4))
  const labelOf = (key, i) => {
    if (mode === 'week') return parseISO(key).toLocaleDateString('en-US', { weekday: 'short' })
    if (mode === 'month') return String(+key.slice(8))
    if (kind === 'day') return `${+key.slice(5, 7)}/${+key.slice(8)}`
    if (kind === 'week') return shortDate(key)
    if (kind === 'year') return key
    return mode !== 'year' && (key.endsWith('-01') || i === 0) ? `${monthName(key)} ’${key.slice(2, 4)}` : monthName(key)
  }
  const groups = new Map()
  for (const d of ds) { const k = keyOf(d); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d) }
  return [...groups].map(([key, dates], i) => ({ key, label: labelOf(key, i), dates }))
}

export function aggregate({ genres, lookup, days, buckets, level, floor = '' }) {
  const gmap = Object.fromEntries(genres.map(g => [g.id, g]))
  const metaOf = id => {
    const c = lookup[id]
    if (!c) return { key: '?', name: 'Unknown', color: '#777777' }
    if (level === 'genre') { const g = gmap[c.genreId]; return { key: c.genreId, name: g ? `${g.id} ${g.name}` : c.genreName, color: g ? g.color : c.color } }
    return { key: id, name: `${id} ${c.name}`, color: c.color }
  }
  const meta = new Map(), totals = new Map()
  const raw = buckets.map(() => new Map())
  let tracked = 0, possible = 0, happySum = 0, happyN = 0
  const logged = new Set()
  const t = today(), cur = currentSlot()

  const seen = new Set()                                           // per-day things (not-logged count, happiness) are counted once per day
  buckets.forEach((b, bi) => {
    for (const date of b.dates) {
      const day = days[date]
      if (!seen.has(date)) {
        seen.add(date)
        if (!floor || date >= floor) possible += date < t ? SLOTS : date === t ? cur : 0   // days before you started tracking don't count as "not logged"
        const h = day ? parseFloat(day.happiness) : NaN
        if (!isNaN(h)) { happySum += h; happyN++ }
      }
      if (!day) continue
      const from = b.slots ? b.slots[0] : 0, to = b.slots ? b.slots[1] : SLOTS - 1      // an hour bucket covers just its two half-hours
      for (let i = from; i <= to; i++) {
        const id = day.slots[i]
        if (!id) continue
        const m = metaOf(id)
        meta.set(m.key, m)
        tracked++; logged.add(date)
        totals.set(m.key, (totals.get(m.key) || 0) + 1)
        raw[bi].set(m.key, (raw[bi].get(m.key) || 0) + 1)
      }
    }
  })

  const series = [...totals].sort((a, b) => b[1] - a[1])
    .map(([key, total]) => ({ ...meta.get(key), total, pct: tracked ? total / tracked : 0 }))
  const shown = series.slice(0, TOP_N)
  if (series.length > TOP_N) {
    const rest = series.slice(TOP_N)
    const total = rest.reduce((a, s) => a + s.total, 0)
    shown.push({ key: 'other', name: 'Other', color: '#8a8a99', total, pct: tracked ? total / tracked : 0 })
  }
  const shownKeys = new Set(shown.map(s => s.key))
  const outBuckets = buckets.map((b, bi) => {
    const vals = new Map()
    let total = 0
    for (const [k, v] of raw[bi]) { const kk = shownKeys.has(k) ? k : 'other'; vals.set(kk, (vals.get(kk) || 0) + v); total += v }
    return { key: b.key, label: b.label, vals, total }
  })
  return { series, shown, shownKeys, buckets: outBuckets, tracked, unlogged: Math.max(0, possible - tracked),
    daysLogged: logged.size, avgHappy: happyN ? happySum / happyN : null }
}

// Where to open when the active year is `year`: today if it's this year, otherwise the last
// logged day of that year (or Jan 1).
export function anchorForYear(year, days, startDate = '') {
  if (year === new Date().getFullYear()) return today()
  const keys = Object.keys(days).filter(d => d.startsWith(String(year))).sort()
  if (keys.length) return keys[keys.length - 1]
  return startDate && startDate.startsWith(String(year)) ? startDate : `${year}-01-01`
}
