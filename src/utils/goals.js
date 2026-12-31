// Goals page = checklists (this file) + a date-by-goal table of day fields marked "Goals page" (components/Goals.jsx).
// A checklist is { id, name, due?: 'YYYY-MM-DD', archived?: 'YYYY-MM-DD' (the day it was archived), items: [{ text, done }] }.
let seq = 0
export const newGoalId = () => 'g' + Date.now().toString(36) + (seq++).toString(36)

const T = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))
export const daysBetween = (a, b) => Math.round((T(b) - T(a)) / 864e5)
export const fmtDate = iso => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '')

// Nothing is pre-filled: your goals are yours. (Anything that looks like a starting list lives only in your own saved data.)
export const DEFAULT_GOALS = []

// day-field columns offered by "Add some starter columns" (generic: yes/no ticks and small counts you fill in each day)
export const START_COLUMNS = [
  { name: 'Exercised', type: 'yesno' }, { name: 'Read before bed', type: 'yesno' }, { name: 'Journaled', type: 'yesno' },
  { name: 'Drank enough water', type: 'yesno' }, { name: 'Called a friend', type: 'yesno' },
  { name: 'Pages read', type: 'number' }, { name: 'Minutes studied', type: 'number' }, { name: 'Words written', type: 'number' },
]

// Saved or synced goals can come from an older version of this tab (which also had counts, numbers, time goals and habits).
// Keep only real checklists, tidied up; if nothing usable is left, start with an empty list.
export const isTarget = g => !!g && g.kind === 'target'
// Targets are saved in the same list as the checklists (so they sync and back up the same way): { id, kind:'target', name, field, start, end, target, tint? }
export function cleanGoals(list) {
  if (!Array.isArray(list)) return DEFAULT_GOALS
  const ok = list.filter(g => g && typeof g === 'object' && g.id && Array.isArray(g.items)).map(g => ({
    id: String(g.id), name: String(g.name ?? ''), due: typeof g.due === 'string' ? g.due : '', ...(typeof g.archived === 'string' && g.archived ? { archived: g.archived } : {}), ...(TINTS.some(t => t.id === g.tint) ? { tint: g.tint } : {}),
    items: g.items.filter(i => i && i.text != null).map(i => ({ text: String(i.text), done: !!i.done })),
  }))
  const tg = list.filter(g => isTarget(g) && g.id && g.field).map(g => ({
    id: String(g.id), kind: 'target', name: String(g.name ?? ''), field: String(g.field), start: String(g.start || ''), end: String(g.end || ''), target: Number(g.target) || 0, ...(Number(g.from) ? { from: Number(g.from) } : {}), ...(g.barFrom ? { barFrom: true } : {}),
    ...(typeof g.archived === 'string' && g.archived ? { archived: g.archived } : {}), ...(TINTS.some(t => t.id === g.tint) ? { tint: g.tint } : {}),
  }))
  return ok.length || tg.length || list.length === 0 ? [...ok, ...tg] : DEFAULT_GOALS
}

// Colors you can tint a checklist or a table column with, to sort goals by type.
export const TINTS = [
  { id: 'red', name: 'Red', c: '#e2604f' }, { id: 'orange', name: 'Orange', c: '#e8964a' },
  { id: 'yellow', name: 'Yellow', c: '#d9c24a' }, { id: 'green', name: 'Green', c: '#5cb85c' },
  { id: 'blue', name: 'Blue', c: '#4a90d9' }, { id: 'purple', name: 'Purple', c: '#9b6bd1' },
  { id: 'pink', name: 'Pink', c: '#e07aa8' },
]
export const tintColor = id => TINTS.find(t => t.id === id)?.c

// A target measures a column over a date range: add up a number column ('sum') or count the days a Yes/No column says yes ('count').
// -> { actual, target, pct, expected (where you "should" be today if you went at an even pace), diff (actual - expected), daysLeft }
export function targetProgress(t, days, asOf) {
  if (!t.start || !t.end || t.end < t.start) return { actual: Number(t.from) || 0, target: t.target, pct: 0, markPct: 0, expected: 0, diff: 0, daysLeft: 0, bad: true }
  const total = daysBetween(t.start, t.end) + 1
  const upTo = asOf < t.end ? asOf : t.end
  const from = Number(t.from) || 0                       // the number you were already at when the target begins (e.g. 250 lessons done)
  let actual = from
  for (let d = t.start; d <= upTo; d = addDay(d)) {
    const v = days[d]?.[t.field]
    if (t.mode === 'count') { if (v === 'y') actual++ } else { const n = parseFloat(v); if (!isNaN(n)) actual += n }
  }
  const elapsed = Math.max(0, Math.min(total, daysBetween(t.start, asOf) + 1))
  const expected = from + ((t.target - from) * elapsed) / total
  // the bar runs 0 → target (so 250 of 700 starts about a third full), or, if you choose, from your starting number → target
  const base = t.barFrom ? from : 0, span = t.target - base
  const frac = x => (span > 0 ? Math.max(0, Math.min(100, ((x - base) / span) * 100)) : 0)
  return { actual, from, target: t.target, pct: frac(actual), markPct: frac(expected), expected, diff: actual - expected, daysLeft: Math.max(0, daysBetween(asOf, t.end)) }
}
function addDay(d) { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + 1); const p = n => String(n).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}` }
