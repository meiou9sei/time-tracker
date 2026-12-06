// Edit history: every batch of cell edits is logged (and saved in localStorage), so Undo works
// after a refresh and any recent batch can be restored from Settings → Data & history.
// An entry: { id, t, ch: [{ date, col, old, new }], undone?, meta? }
import { shortDate } from './time.js'

const KEY = 'tt:log'
const MAX_ENTRIES = 150
const MAX_AGE = 30 * 86400000
const MAX_CHANGES = 4000

export function loadLog() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}

export function trimLog(log) {
  const cutoff = Date.now() - MAX_AGE
  let out = log.filter(e => e.t >= cutoff)
  if (out.length > MAX_ENTRIES) out = out.slice(-MAX_ENTRIES)
  let total = out.reduce((a, e) => a + e.ch.length, 0)
  while (out.length > 1 && total > MAX_CHANGES) total -= out.shift().ch.length
  return out
}

export function saveLog(log) {
  let l = log
  for (let i = 0; i < 6; i++) {            // if storage is full, drop the oldest half and retry
    try { localStorage.setItem(KEY, JSON.stringify(l)); return l } catch { l = l.slice(Math.ceil(l.length / 2)) }
  }
  return l
}

// Add a batch to the log. A new edit discards entries that were undone (they can no longer be redone),
// and typing into the same cell within 8s updates the previous entry instead of adding a new one.
export function addEntry(log, rec, meta, now = Date.now()) {
  const out = log.map(e => ({ ...e, ch: e.ch.map(c => ({ ...c })) })).filter(e => !e.undone)
  const last = out[out.length - 1]
  const same = last && !meta && !last.meta && now - last.t < 8000 && rec.length === 1 && last.ch.length === 1 &&
    last.ch[0].date === rec[0].date && last.ch[0].col === rec[0].col
  if (same) {
    last.ch[0].new = rec[0].new; last.t = now
    if (last.ch[0].new === last.ch[0].old) out.pop()
  } else out.push({ id: now + ':' + Math.random().toString(36).slice(2, 6), t: now, ch: rec, ...(meta ? { meta } : {}) })
  return trimLog(out)
}
// Undone entries are always the tail of the log, so: next to undo = last live entry; next to redo = first undone.
export const undoIndex = log => { let i = log.length - 1; while (i >= 0 && log[i].undone) i--; return i }
export const redoIndex = log => log.findIndex(e => e.undone)

// "6 slots → 8.1 · Weight: 163.5" and a date label, for the history list.
export function describe(entry, fields) {
  const ch = entry.ch
  const dates = [...new Set(ch.map(c => c.date))].sort()
  const slots = ch.filter(c => typeof c.col === 'number')
  const flds = ch.filter(c => typeof c.col === 'string' && c.col[0] !== '#')
  const notes = ch.filter(c => typeof c.col === 'string' && c.col[0] === '#')
  const parts = []
  if (slots.length) {
    const vals = [...new Set(slots.map(c => c.new || 'cleared'))]
    parts.push(`${slots.length} slot${slots.length === 1 ? '' : 's'} → ${vals.slice(0, 3).join(', ')}${vals.length > 3 ? '…' : ''}`)
  }
  for (const c of flds.slice(0, 2)) {
    const f = fields.find(x => x.id === c.col)
    const v = f?.type === 'yesno' ? (c.new === 'y' ? '✓' : c.new === 'n' ? '✗' : c.new === 'm' ? '–' : 'cleared') : (c.new || 'cleared')
    parts.push(`${f ? f.name : 'field'}: ${v}`)
  }
  if (flds.length > 2) parts.push(`+${flds.length - 2} more fields`)
  if (notes.length) parts.push(`${notes.length} cell note${notes.length === 1 ? '' : 's'}`)
  const dateText = dates.length === 1 ? shortDate(dates[0]) : `${shortDate(dates[0])} – ${shortDate(dates[dates.length - 1])}`
  const when = new Date(entry.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  return { when, dateText, what: parts.join(' · ') || 'edit', revert: !!entry.meta?.revert }
}
