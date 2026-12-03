// "Save as image": draws a year, a month, or the stats page onto a canvas and downloads a PNG.
// Colors come from the current theme, so a light-mode export looks light.
import { SLOTS, dayName } from './time.js'
import { yearLayout, paintHeat } from './heat.js'
import { niceStep } from './chart.js'

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const fmtH = slots => `${Math.round(slots * 5) / 10}h`

export function themeColors() {
  const c = getComputedStyle(document.documentElement)
  const v = n => c.getPropertyValue(n).trim()
  return { bg: v('--bg') || '#16161a', panel: v('--panel') || '#1f1f26', line: v('--line') || '#33333d', text: v('--text') || '#e8e8ee', dim: v('--dim') || '#8a8a99', cell: v('--cell') || '#2a2a32' }
}

const measure = () => document.createElement('canvas').getContext('2d')

function wrapLines(g, text, maxW) {
  const lines = []
  for (const para of String(text).split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word
      if (g.measureText(t).width > maxW && line) { lines.push(line); line = word } else line = t
    }
    lines.push(line)
  }
  return lines
}

// Lay out a wrapping row of "swatch + label" items. Returns positions and total height.
function legendLayout(g, items, maxW, lineH = 20) {
  g.font = `12px ${SANS}`
  let x = 0, y = 0
  const placed = items.map(it => {
    const w = 16 + g.measureText(it.label).width + 18
    if (x + w > maxW && x > 0) { x = 0; y += lineH }
    const p = { x, y, it }
    x += w
    return p
  })
  return { placed, h: items.length ? y + lineH : 0 }
}
function drawLegend(g, layout, ox, oy, t) {
  g.font = `12px ${SANS}`; g.textBaseline = 'middle'
  for (const { x, y, it } of layout.placed) {
    g.fillStyle = it.color; g.fillRect(ox + x, oy + y + 4, 10, 10)
    g.fillStyle = t.dim; g.fillText(it.label, ox + x + 16, oy + y + 9)
  }
}

function topRounded(g, x, y, w, h, r) {
  r = Math.min(r, h, w / 2)
  g.beginPath()
  g.moveTo(x, y + h); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y)
  g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h); g.closePath()
  g.fill()
}

function newCanvas(w, h, S, bg) {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w * S); c.height = Math.ceil(h * S)
  const g = c.getContext('2d')
  g.scale(S, S)
  g.fillStyle = bg; g.fillRect(0, 0, w, h)
  return { c, g }
}

export function downloadCanvas(canvas, name) {
  canvas.toBlob(b => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(b)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }, 'image/png')
}

// ---- whole year --------------------------------------------------------------------------
export function exportYear({ year, dates, days, lookup, genres, startDate, reflections = {}, match = null, filterText = '' }) {
  const t = themeColors(), S = 2, cw = 12, rh = 6, LAB = 34, PAD = 24, LANE = 300
  const { rowY, H } = yearLayout(dates, rh)
  const gw = LAB + SLOTS * cw
  const months = []
  dates.forEach((d, i) => { const k = d.slice(0, 7); const m = months[months.length - 1]; if (!m || m.k !== k) months.push({ k, first: i, last: i }); else m.last = i })
  const hasNotes = months.some(m => reflections['m:' + m.k])
  const W = PAD * 2 + gw + (hasNotes ? 16 + LANE : 0)

  const sg = measure()
  sg.font = `13px ${SANS}`
  const yearNote = reflections['y:' + year] || ''
  const noteLines = yearNote ? wrapLines(sg, yearNote, W - PAD * 2) : []
  const headH = 40 + (noteLines.length ? noteLines.length * 18 + 8 : 0)
  const legend = legendLayout(sg, genres.map(g => ({ color: g.color, label: `${g.id} ${g.name}` })), W - PAD * 2)
  const { c, g } = newCanvas(W, PAD + headH + H + 14 + legend.h + PAD, S, t.bg)

  g.textBaseline = 'top'
  g.fillStyle = t.text; g.font = `600 22px ${SANS}`; g.fillText(`${year} · Time Tracker${filterText ? ' · ' + filterText : ''}`, PAD, PAD)
  g.font = `13px ${SANS}`; g.fillStyle = t.text
  noteLines.forEach((l, i) => g.fillText(l, PAD, PAD + 34 + i * 18))

  const y0 = PAD + headH
  g.save(); g.translate(PAD, y0)
  paintHeat(g, { dates, rowY, cw, rh, lab: LAB, days, lookup, startDate, year, empty: t.cell, dim: t.dim, hourStep: 3, match })
  if (hasNotes) {
    g.font = `12px ${SANS}`
    for (const m of months) {
      const text = reflections['m:' + m.k]
      if (!text) continue
      const top = rowY[m.first], h = rowY[m.last] + rh - top - 2
      const x = gw + 16
      g.fillStyle = t.panel; g.fillRect(x, top, LANE, h)
      g.save(); g.beginPath(); g.rect(x, top, LANE, h); g.clip()
      g.fillStyle = t.text; g.textBaseline = 'top'
      wrapLines(g, text, LANE - 16).forEach((l, i) => g.fillText(l, x + 8, top + 6 + i * 15))
      g.restore()
    }
  }
  g.restore()
  drawLegend(g, legend, PAD, y0 + H + 14, t)
  downloadCanvas(c, `time-tracker-${year}.png`)
}

// ---- one month ---------------------------------------------------------------------------
export function exportMonth({ year, month, dates, days, lookup, genres, reflection = '', startDate }) {
  const t = themeColors(), S = 2, cw = 20, rh = 24, LAB = 70, TOP = 24, PAD = 24
  const W = PAD * 2 + LAB + SLOTS * cw
  const sg = measure()
  sg.font = `13px ${SANS}`
  const noteLines = reflection ? wrapLines(sg, reflection, W - PAD * 2) : []
  const legend = legendLayout(sg, genres.map(g => ({ color: g.color, label: `${g.id} ${g.name}` })), W - PAD * 2)
  const title = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const gridH = TOP + dates.length * rh
  const { c, g } = newCanvas(W, PAD + 40 + gridH + 14 + legend.h + (noteLines.length ? noteLines.length * 18 + 20 : 0) + PAD, S, t.bg)

  g.textBaseline = 'top'
  g.fillStyle = t.text; g.font = `600 22px ${SANS}`; g.fillText(`${title} · Time Tracker`, PAD, PAD)
  const y0 = PAD + 40
  g.save(); g.translate(PAD, y0)
  g.font = `10px ${SANS}`; g.fillStyle = t.dim; g.textBaseline = 'top'
  for (let h = 0; h < 24; h++) g.fillText(String(h), LAB + h * 2 * cw + 2, 6)
  dates.forEach((date, r) => {
    const y = TOP + r * rh
    const dow = new Date(date + 'T00:00:00').getDay()
    g.globalAlpha = startDate && date < startDate ? 0.3 : 1
    g.fillStyle = dow === 0 || dow === 6 ? 'rgba(34,197,94,0.35)' : 'rgba(229,57,53,0.30)'
    g.fillRect(0, y, LAB - 4, rh - 1)
    g.fillStyle = t.text; g.font = `12px ${SANS}`; g.textBaseline = 'middle'
    g.fillText(`${date.slice(8)} ${dayName(date).slice(0, 3)}`, 6, y + rh / 2)
    const slots = days[date]?.slots
    g.font = `10px ${SANS}`; g.textAlign = 'center'
    for (let i = 0; i < SLOTS; i++) {
      const id = slots?.[i]
      const cat = id && lookup[id]
      g.fillStyle = id ? (cat?.color || '#777') : t.cell
      g.fillRect(LAB + i * cw, y, cw - 1, rh - 1)
      if (id) { g.fillStyle = cat?.fg || '#fff'; g.fillText(id, LAB + i * cw + cw / 2, y + rh / 2) }
    }
    g.textAlign = 'left'; g.globalAlpha = 1
  })
  g.restore()
  const ly = y0 + gridH + 14
  drawLegend(g, legend, PAD, ly, t)
  g.textBaseline = 'top'; g.font = `13px ${SANS}`; g.fillStyle = t.text
  noteLines.forEach((l, i) => g.fillText(l, PAD, ly + legend.h + 14 + i * 18))
  downloadCanvas(c, `time-tracker-${year}-${String(month + 1).padStart(2, '0')}.png`)
}

// ---- the stats page ----------------------------------------------------------------------
export function exportStats({ title, subtitle, kpis, agg, unit }) {
  const t = themeColors(), S = 2, W = 900, PAD = 24
  const sg = measure()
  const legend = legendLayout(sg, agg.shown.map(s => ({ color: s.color, label: s.name })), W - PAD * 2)
  const rows = agg.series.length
  const chartH = 230, kpiH = 62, blockH = Math.max(200, rows * 24 + 8)
  const H = PAD + 58 + kpiH + 22 + 22 + chartH + 8 + legend.h + 26 + 22 + blockH + PAD
  const { c, g } = newCanvas(W, H, S, t.bg)

  g.textBaseline = 'top'
  g.fillStyle = t.text; g.font = `600 22px ${SANS}`; g.fillText(title, PAD, PAD)
  g.fillStyle = t.dim; g.font = `13px ${SANS}`; g.fillText(subtitle, PAD, PAD + 30)

  let y = PAD + 58
  const bw = (W - PAD * 2 - 30) / 4
  kpis.forEach((k, i) => {
    const x = PAD + i * (bw + 10)
    g.fillStyle = t.panel; g.fillRect(x, y, bw, kpiH)
    g.fillStyle = t.dim; g.font = `11px ${SANS}`; g.fillText(k.label, x + 10, y + 9)
    g.fillStyle = t.text; g.font = `600 ${k.value.length > 14 ? 14 : 22}px ${SANS}`
    let v = k.value
    while (g.measureText(v).width > bw - 20 && v.length > 3) v = v.slice(0, -2)
    g.fillText(v === k.value ? v : v + '…', x + 10, y + 28)
  })
  y += kpiH + 22

  // stacked columns
  g.fillStyle = t.dim; g.font = `600 13px ${SANS}`; g.fillText(unit, PAD, y); y += 22
  const ml = 34, mt = 6, mb = 22, plotW = W - PAD * 2 - ml, plotH = chartH - mt - mb
  const maxH = Math.max(1, ...agg.buckets.map(b => b.total)) / 2
  const step = niceStep(maxH / 4)
  const top = Math.max(step, Math.ceil(maxH / step) * step)
  const Y = v => y + mt + plotH - (v / top) * plotH
  g.font = `10px ${SANS}`; g.textBaseline = 'middle'
  for (let v = 0; v <= top + 1e-9; v += step) {
    g.strokeStyle = t.line; g.lineWidth = 1; g.beginPath(); g.moveTo(PAD + ml, Y(v)); g.lineTo(PAD + ml + plotW, Y(v)); g.stroke()
    g.fillStyle = t.dim; g.textAlign = 'right'; g.fillText(String(v), PAD + ml - 6, Y(v))
  }
  const band = plotW / agg.buckets.length, bar = Math.max(2, Math.min(24, band - 3)), every = Math.max(1, Math.ceil(26 / band))
  agg.buckets.forEach((b, i) => {
    const cx = PAD + ml + band * (i + 0.5)
    let cum = 0
    const segs = agg.shown.filter(s => b.vals.get(s.key))
    segs.forEach((s, si) => {
      const v = b.vals.get(s.key) / 2
      const y1 = Y(cum + v), y0 = Y(cum)
      cum += v
      g.fillStyle = s.color
      topRounded(g, cx - bar / 2, y1 + 1, bar, Math.max(1, y0 - y1 - 2), si === segs.length - 1 ? 4 : 0)
    })
    if (i % every === 0) { g.fillStyle = t.dim; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(b.label, cx, y + mt + plotH + 6); g.textBaseline = 'middle' }
  })
  g.textAlign = 'left'
  y += chartH + 8
  drawLegend(g, legend, PAD, y, t)
  y += legend.h + 26

  // donut + ranked list
  g.textBaseline = 'top'; g.fillStyle = t.dim; g.font = `600 13px ${SANS}`; g.fillText('Where the time went', PAD, y); y += 22
  const cx = PAD + 95, cy = y + blockH / 2, R = 70
  let a = -Math.PI / 2
  g.lineWidth = 26
  agg.shown.forEach(s => {
    const ang = (s.total / agg.tracked) * Math.PI * 2, gap = 2 / R
    if (ang > gap * 1.2) { g.strokeStyle = s.color; g.beginPath(); g.arc(cx, cy, R, a + gap / 2, a + ang - gap / 2); g.stroke() }
    a += ang
  })
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillStyle = t.text; g.font = `600 22px ${SANS}`; g.fillText(fmtH(agg.tracked), cx, cy - 6)
  g.fillStyle = t.dim; g.font = `12px ${SANS}`; g.fillText('tracked', cx, cy + 14)
  g.textAlign = 'left'
  const rx = PAD + 220, rw = W - PAD - rx, max = agg.series[0]?.total || 1
  agg.series.forEach((s, i) => {
    const ry = y + 4 + i * 24
    g.fillStyle = s.color; g.fillRect(rx, ry + 5, 10, 10)
    g.fillStyle = t.text; g.font = `12px ${SANS}`; g.textBaseline = 'middle'
    let nm = s.name
    while (g.measureText(nm).width > 190 && nm.length > 3) nm = nm.slice(0, -2)
    g.fillText(nm === s.name ? nm : nm + '…', rx + 18, ry + 10)
    const bx = rx + 220, bmax = rw - 220 - 100
    g.fillStyle = s.color; g.fillRect(bx, ry + 5, Math.max(2, (s.total / max) * bmax), 10)
    g.fillStyle = t.dim; g.textAlign = 'right'
    g.fillText(`${fmtH(s.total)}  ${Math.round(s.pct * 100)}%`, rx + rw, ry + 10); g.textAlign = 'left'
  })
  downloadCanvas(c, `time-tracker-stats.png`)
}
