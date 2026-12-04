// Year-view "Habits" heatmap: one square per day for each day field (yes/no, number, text).
import { gradientColor, gradientOf, textFillStyle } from './gradient.js'
import { yesNoOpts, yesNoWord } from './cells.js'

const GREEN = '#1f9d55', RED = '#c0392b', PURPLE = '#7c3aed'
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isNaN(n) ? null : n }

// min/max of a number field over some dates (for shading when the field has no red→green gradient of its own)
export function numberRange(field, dates, days) {
  let min = Infinity, max = -Infinity
  for (const d of dates) { const n = num(days[d]?.[field.id]); if (n != null) { min = Math.min(min, n); max = Math.max(max, n) } }
  return min === Infinity ? null : { min, max }
}

// What to paint for one day of one field: { bg, alpha } (alpha < 1 shades the theme's accent), or null when there's nothing to show.
export function habitCell(field, value, date, { today, range }) {
  const v = value == null ? '' : value
  if (field.type === 'yesno') {
    if (v === 'y') return { bg: yesNoOpts(field).flip ? RED : GREEN, alpha: 1 }
    if (v === 'n') return { bg: yesNoOpts(field).flip ? GREEN : RED, alpha: 1 }
    return v === 'm' ? { bg: PURPLE, alpha: 1 } : null
  }
  if (field.type === 'text') {
    const s = textFillStyle(field, v, date, today)
    if (s) return { bg: s.background, alpha: 1 }
    return String(v).trim() ? { bg: GREEN, alpha: 1 } : null
  }
  const n = num(v)
  if (n == null) return null
  const g = gradientOf(field)
  if (g.on && g.max > g.min) { let t = Math.max(0, Math.min(1, (n - g.min) / (g.max - g.min))); if (g.reverse) t = 1 - t; return { bg: gradientColor(t), alpha: 1 } }
  if (!range || range.max === range.min) return { bg: 'var(--accent)', alpha: 0.8 }
  return { bg: 'var(--accent)', alpha: 0.2 + 0.8 * (n - range.min) / (range.max - range.min) }
}

// The text shown for a day, e.g. "Yes", "82.5", or the note's first words.
export function habitText(field, value) {
  if (value == null || value === '') return '—'
  if (field.type === 'yesno') return yesNoWord(value) || '—'
  const s = String(value).trim()
  return s.length > 60 ? s.slice(0, 60) + '…' : s || '—'
}

// One-line totals for a field over a set of dates.
export function habitSummary(field, dates, days) {
  const vals = dates.map(d => days[d]?.[field.id]).filter(v => v != null && v !== '')
  if (field.type === 'yesno') { const c = k => vals.filter(v => v === k).length; return `✓ ${c('y')} · ✗ ${c('n')}` + (c('m') ? ` · – ${c('m')}` : '') }
  if (field.type === 'text') { const n = vals.filter(v => String(v).trim()).length; return `${n} day${n === 1 ? '' : 's'}` }
  const ns = vals.map(num).filter(n => n != null)
  return ns.length ? `avg ${Math.round(ns.reduce((a, b) => a + b, 0) / ns.length * 10) / 10} · ${ns.length} days` : 'no data'
}
