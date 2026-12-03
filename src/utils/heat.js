// Shared by the Year view (on screen) and the image export: one row per day, one cell per half hour.
import { SLOTS } from './time.js'

// Y position of every day row, with a small gap between months.
export function yearLayout(dates, rh, mg = 6, top = 16) {
  const rowY = dates.map((d, i) => top + i * rh + (+d.slice(5, 7) - 1) * mg)
  return { rowY, H: top + dates.length * rh + 12 * mg }
}

// `match` (optional): a function id -> boolean; logged cells that don't match are drawn very faint so the matching ones stand out.
export function paintHeat(g, { dates, rowY, cw, rh, lab, days, lookup, startDate, year, empty, dim, hourStep, match = null }) {
  g.font = '10px system-ui, sans-serif'
  g.fillStyle = dim
  g.textBaseline = 'top'
  for (let h = 0; h < 24; h += hourStep) g.fillText(String(h), lab + h * 2 * cw, 2)
  dates.forEach((date, r) => {
    const y = rowY[r]
    if (date.slice(8) === '01') {
      g.fillStyle = dim; g.textBaseline = 'middle'
      g.fillText(new Date(year, +date.slice(5, 7) - 1, 1).toLocaleDateString('en-US', { month: 'short' }), 2, y + rh / 2)
      g.textBaseline = 'top'
    }
    const slots = days[date]?.slots
    const base = startDate && date < startDate ? 0.25 : 1     // days before you started tracking
    for (let i = 0; i < SLOTS; i++) {
      const id = slots?.[i]
      g.globalAlpha = id && match && !match(id) ? base * 0.12 : base
      g.fillStyle = id ? (lookup[id]?.color || '#777') : empty
      g.fillRect(lab + i * cw, y, cw - (cw >= 5 ? 1 : 0), rh - 1)
    }
    g.globalAlpha = 1
  })
}
