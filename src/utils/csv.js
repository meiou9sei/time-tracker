// CSV in the same shape as the Google Sheet:
// Date, Day, 0:00 ... 23:30, then one column per field (Happiness, Weight, ..., Notes)
import { SLOTS, slotLabel, dayName } from './time.js'
import { normalizeValue } from './cells.js'
import { emptyDay } from './storage.js'

const esc = v => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const showValue = (f, v) => (f.type === 'yesno' ? (v === 'y' ? 'Yes' : v === 'n' ? 'No' : '') : (v ?? ''))

export function toCSV(days, fields) {
  const head = ['Date', 'Day', ...Array.from({ length: SLOTS }, (_, i) => slotLabel(i)), ...fields.map(f => f.name)]
  const rows = Object.keys(days).sort().map(d => {
    const x = days[d]
    return [d, dayName(d), ...x.slots, ...fields.map(f => showValue(f, x[f.id]))].map(esc).join(',')
  })
  return [head.map(esc).join(','), ...rows].join('\n')
}

function parseRows(text) {
  const rows = []
  let row = [], cur = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++ }
      else if (c === '"') q = false
      else cur += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cur); rows.push(row); row = []; cur = ''
    } else cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows
}

const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
const ALIASES = { happy: 'happiness' }

function guessType(values) {
  const v = values.filter(x => String(x).trim() !== '')
  if (!v.length) return null                                   // empty column: ignore it
  if (v.every(x => !isNaN(Number(String(x).replace(/,/g, ''))))) return 'number'
  if (v.every(x => ['y', 'yes', 'n', 'no', 'true', 'false'].includes(String(x).trim().toLowerCase()))) return 'yesno'
  return 'text'
}

// Finds the Date column and the 0:00 column from the header, so a straight export of your
// sheet works (extra leading columns are fine). Columns after the 23:30 slot are matched to
// your fields by name; anything unmatched comes back in `unmatched` so the caller can offer
// to add it as a new field.
export function fromCSV(text, fields) {
  const all = parseRows(text)
  const head = (all[0] || []).map(h => String(h).trim())
  let dateIdx = head.findIndex(h => norm(h) === 'date')
  if (dateIdx < 0) dateIdx = 0
  let slotIdx = head.findIndex(h => /^0?0:00$/.test(h))
  if (slotIdx < 0) slotIdx = dateIdx + 2

  const byName = new Map()
  fields.forEach(f => { byName.set(norm(f.name), f); byName.set(norm(f.id), f) })
  const colField = {}
  const unmatched = []
  for (let i = slotIdx + SLOTS; i < head.length; i++) {
    const n = norm(head[i])
    if (!n) continue
    const f = byName.get(n) || byName.get(ALIASES[n])
    if (f) colField[i] = f
    else {
      const type = guessType(all.slice(1).map(r => r[i] || ''))
      if (type) unmatched.push({ name: head[i].replace(/:$/, '').trim(), index: i, type })
    }
  }

  const days = {}
  for (const r of all.slice(1)) {
    const date = (r[dateIdx] || '').trim().replace(/\//g, '-')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    const d = emptyDay()
    for (let i = 0; i < SLOTS; i++) d.slots[i] = (r[slotIdx + i] || '').trim()
    for (const [i, f] of Object.entries(colField)) {
      const v = normalizeValue(f, r[i] || '')
      if (v) d[f.id] = v
    }
    days[date] = d
  }
  return { days, unmatched }
}
