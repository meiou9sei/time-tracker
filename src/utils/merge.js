// Merging two versions of the same day, cell by cell. Every cell edit records a stamp in `_t` (cell address -> stamp):
// slots by index ("10"), fields by id ("weight"), cell notes as "#" + key ("#10"). For each cell the newer stamp wins, so two
// devices that edited DIFFERENT cells of one day both keep their edits.
// A cell with no stamp of its own was last touched at the day's base stamp `_b` — or, for days saved before per-cell stamps
// existed (no `_t`), at the day's `_u`. Equal stamps: the larger value wins on both sides, so every device ends up with the
// same result.
import { SLOTS, addDays } from './time.js'
import { setCell } from './cells.js'

const META = new Set(['slots', '_c', '_t', '_u', '_b'])
export const T_KEEP_DAYS = 14          // per-cell stamps are only kept for recent days (older days fall back to one stamp), so storage stays small

// the stamp of any cell that has no entry in `_t`
export const baseOf = d => d._b ?? (d._t ? 0 : d._u ?? 0)
export const cellTs = (d, key) => d._t?.[key] ?? baseOf(d)

// One edit to one cell. `stamp` comes from the clock.
export function applyEdit(day, col, value, stamp) { return touchCells(setCell(day, col, value), [col], stamp) }
// Mark cells as changed at `stamp` (also used when category numbers are renumbered).
export function touchCells(day, cols, stamp) {
  const t = { ...(day._t || {}) }
  const b = baseOf(day)                                  // first per-cell stamp on this day: everything unlisted dates from before
  cols.forEach(c => (t[String(c)] = stamp))
  const out = { ...day, _t: t, _u: stamp }
  if (b) out._b = b
  return out
}

export function mergeDay(a, b) {
  const out = { slots: Array(SLOTS).fill('') }, t = {}, c = {}
  const choose = (key, va, vb) => {
    const ta = cellTs(a, key), tb = cellTs(b, key)
    const useB = tb > ta || (tb === ta && String(vb ?? '') > String(va ?? ''))
    if (a._t?.[key] !== undefined || b._t?.[key] !== undefined) t[key] = Math.max(ta, tb)
    return useB ? vb : va
  }
  for (let i = 0; i < SLOTS; i++) out.slots[i] = choose(String(i), a.slots?.[i] || '', b.slots?.[i] || '') || ''
  const fieldKeys = new Set([...Object.keys(a), ...Object.keys(b)].filter(k => !META.has(k)))
  for (const k of fieldKeys) { const v = choose(k, a[k], b[k]); if (v !== undefined) out[k] = v }
  const noteKeys = new Set([...Object.keys(a._c || {}), ...Object.keys(b._c || {}),
    ...[...Object.keys(a._t || {}), ...Object.keys(b._t || {})].filter(k => k[0] === '#').map(k => k.slice(1))])
  for (const k of noteKeys) { const v = choose('#' + k, a._c?.[k], b._c?.[k]); if (v) c[k] = v }
  if (Object.keys(c).length) out._c = c
  if (Object.keys(t).length) out._t = t
  const base = Math.max(baseOf(a), baseOf(b))
  if (base && (out._t || a._t || b._t)) out._b = base
  const u = Math.max(a._u || 0, b._u || 0)
  if (u) out._u = u
  return out
}

// Same content? (ignores key order and empty extras)
const stable = x => (Array.isArray(x) ? `[${x.map(stable).join(',')}]` : x && typeof x === 'object'
  ? `{${Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + stable(x[k])).join(',')}}` : JSON.stringify(x))
const norm = d => {
  const o = { ...d, slots: Array.from({ length: SLOTS }, (_, i) => d.slots?.[i] || '') }
  if (!o._c || !Object.keys(o._c).length) delete o._c
  if (!o._t || !Object.keys(o._t).length) delete o._t
  if (!o._u) delete o._u
  if (!o._b) delete o._b
  return o
}
export const sameDay = (a, b) => stable(norm(a)) === stable(norm(b))

// The latest stamp anywhere in a day (so a clock can move past everything it has seen).
export function maxStamp(day) { return Math.max(day._u || 0, day._b || 0, ...Object.values(day._t || {})) }

// Drop per-cell stamps from days older than T_KEEP_DAYS: from then on the whole day counts as last touched at its `_u`.
export function pruneT(day, date, today) {
  if (!day._t || date >= addDays(today, -T_KEEP_DAYS)) return day
  const { _t, _b, ...rest } = day
  return { ...rest, _b: day._u || 0 }
}
export function pruneAll(days, today) {
  let out = days
  for (const [d, v] of Object.entries(days)) {
    const p = pruneT(v, d, today)
    if (p !== v) { if (out === days) out = { ...days }; out[d] = p }
  }
  return out
}
