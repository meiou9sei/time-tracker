import { parseISO } from './time.js'

export const DAY_STYLES = [
  ['combo', 'Weekday/weekend + month gradient'],
  ['weekend', 'Weekday / weekend'],
  ['month', 'Month gradient'],
  ['week', 'One colour per weekday'],
  ['plain', 'Plain'],
]

const WEEKDAY = 'hsl(0 70% 45% / .55)'
const WEEKEND = 'hsl(140 60% 38% / .55)'
const WEEK_HUES = [300, 355, 25, 50, 130, 195, 250]   // Sun..Sat

// Semi-transparent tints (they sit over the panel colour, so they work in light and dark).
// Returns { date, day } CSS colours, or undefined for "no tint".
export function dayColors(iso, style) {
  const d = parseISO(iso)
  const dow = d.getDay()
  const dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const f = (d.getDate() - 1) / Math.max(1, dim - 1)
  const gradient = `hsl(${Math.round(220 - f * 220)} 65% 45% / .55)`   // blue at the 1st -> red at month end
  const weekend = dow === 0 || dow === 6 ? WEEKEND : WEEKDAY
  const week = `hsl(${WEEK_HUES[dow]} 60% 45% / .55)`
  switch (style) {
    case 'combo': return { date: gradient, day: weekend }
    case 'weekend': return { date: weekend, day: weekend }
    case 'month': return { date: gradient, day: gradient }
    case 'week': return { date: week, day: week }
    default: return {}
  }
}

// Inline style that tints a cell but keeps the opaque panel colour underneath.
export const tint = c => (c ? { backgroundImage: `linear-gradient(${c}, ${c})` } : undefined)
