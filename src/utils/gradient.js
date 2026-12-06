// Color a Number field's cell by its value: red (low) → green (high), between a min and a max you choose.
// Happiness defaults to on with 1–10; every other Number field is off until you turn it on in Settings.
import { textOn } from './categories.js'

export function gradientOf(field) {
  if (field.gradient) return { on: false, min: 1, max: 10, reverse: false, ...field.gradient }
  if (field.id === 'happiness' && field.type === 'number') return { on: true, min: 1, max: 10, reverse: false }
  return { on: false, min: 0, max: 10, reverse: false }
}

function hslToHex(h, s, l) {
  const a = s * Math.min(l, 1 - l)
  const f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)) }
  return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}

// 0 = red … 1 = green (through orange, yellow, lime)
export function gradientColor(t) { return hslToHex(Math.max(0, Math.min(1, t)) * 120, 0.68, 0.42) }

// The cell's style for a value, or undefined when the field has no gradient / the value isn't a number.
export function gradientStyle(field, value) {
  if (field.type !== 'number' || value === '' || value == null) return undefined
  const g = gradientOf(field)
  if (!g.on || !(g.max > g.min)) return undefined
  const n = parseFloat(String(value).replace(/,/g, ''))
  if (isNaN(n)) return undefined
  let t = (n - g.min) / (g.max - g.min)
  t = Math.max(0, Math.min(1, t))
  if (g.reverse) t = 1 - t
  const bg = gradientColor(t)
  return { background: bg, color: textOn(bg) }
}

// Text fields can show "filled in or not": green when there's text, red when there isn't. Red is never used for a day that
// hasn't happened yet, nor for days before the field's own start date (`fillFrom`), so history doesn't look like failures.
// Same greens/reds as Yes/No cells.
export function textFillStyle(field, value, date, today) {
  if (field.type !== 'text' || !field.fillColor) return undefined
  if (String(value ?? '').trim()) return { background: '#1f9d55', color: '#fff' }
  if (date > today) return undefined
  if (field.fillFrom && date < field.fillFrom) return undefined
  return { background: '#c0392b', color: '#fff' }
}
