import { addDays, currentSlot, dateRange, parseISO, shortDate, toISO, today, SLOTS } from './time.js'

export const MODES = [['week', 'Week'], ['month', 'Month'], ['year', 'Year'], ['all', 'All']]
const TOP_N = 8

export function rangeFor(mode, anchor, days, startDate = '') {
  const d = parseISO(anchor)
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
  if (mode === 'week') return addDays(anchor, 7 * n)
  if (mode === 'month') return toISO(new Date(d.getFullYear(), d.getMonth() + n, 1))
  return toISO(new Date(d.getFullYear() + n, 0, 1))
}

const monthName = key => new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, 1).toLocaleDateString('en-US', { month: 'short' })

export function bucketsFor(mode, range) {
  const ds = dateRange(range.start, range.end)
  const months = (+range.end.slice(0, 4) - +range.start.slice(0, 4)) * 12 + (+range.end.slice(5, 7) - +range.start.slice(5, 7)) + 1
  const byYear = mode === 'all' && months > 36
  const keyOf = d => (mode === 'week' || mode === 'month' ? d : byYear ? d.slice(0, 4) : d.slice(0, 7))
  const labelOf = (key, i) => {
    if (mode === 'week') return parseISO(key).toLocaleDateString('en-US', { weekday: 'short' })
    if (mode === 'month') return String(+key.slice(8))
    if (byYear) return key
    return mode === 'all' && (key.endsWith('-01') || i === 0) ? `${monthName(key)} ’${key.slice(2, 4)}` : monthName(key)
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

  buckets.forEach((b, bi) => {
    for (const date of b.dates) {
      if (!floor || date >= floor) possible += date < t ? SLOTS : date === t ? cur : 0   // days before you started tracking don't count as "not logged"
      const day = days[date]
      if (!day) continue
      for (const id of day.slots) {
        if (!id) continue
        const m = metaOf(id)
        meta.set(m.key, m)
        tracked++; logged.add(date)
        totals.set(m.key, (totals.get(m.key) || 0) + 1)
        raw[bi].set(m.key, (raw[bi].get(m.key) || 0) + 1)
      }
      const h = parseFloat(day.happiness)
      if (!isNaN(h)) { happySum += h; happyN++ }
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
