import { useMemo, useState } from 'react'
import { niceStep } from '../utils/chart.js'
import { parseISO } from '../utils/time.js'

const dayNum = iso => { const [y, m, d] = iso.split('-'); return Date.UTC(+y, +m - 1, +d) / 86400000 }   // timezone-proof day index
const fmtDate = (iso, long) => parseISO(iso).toLocaleDateString('en-US', long ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' })

// One series, one line: x is calendar time, y is the value. Points are connected across
// gaps (these are samples, not a continuous reading). Hover snaps to the nearest entry.
export default function LineChart({ points, domain, yFixed, fmt, width, label }) {
  const [hov, setHov] = useState(null)
  const H = 150, ml = 40, mr = 12, mt = 10, mb = 22
  const plotW = Math.max(80, width - ml - mr), plotH = H - mt - mb
  const [x0, x1] = [dayNum(domain[0]), Math.max(dayNum(domain[1]), dayNum(domain[0]) + 1)]

  const pts = useMemo(() => points.map(p => ({ ...p, n: dayNum(p.date) })).filter(p => p.n >= x0 && p.n <= x1), [points, x0, x1])
  const { lo, hi, ticks } = useMemo(() => {
    let lo, hi
    if (yFixed) [lo, hi] = yFixed
    else {
      const vs = pts.map(p => p.v)
      const mn = Math.min(...vs), mx = Math.max(...vs)
      const pad = (mx - mn || Math.abs(mx) * 0.05 || 1) * 0.15
      lo = mn - pad; hi = mx + pad
    }
    const step = niceStep((hi - lo) / 3)
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step
    const t = []
    for (let v = lo; v <= hi + 1e-9; v += step) t.push(Math.round(v * 1000) / 1000)
    return { lo, hi, ticks: t }
  }, [pts, yFixed])

  const X = n => ml + ((n - x0) / (x1 - x0)) * plotW
  const Y = v => mt + plotH - ((v - lo) / (hi - lo || 1)) * plotH
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.n).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ')
  const area = pts.length > 1 ? `${line} L${X(pts[pts.length - 1].n)},${mt + plotH} L${X(pts[0].n)},${mt + plotH} Z` : ''
  const last = pts[pts.length - 1]
  const dots = pts.length <= 45

  const xticks = Array.from({ length: 5 }, (_, i) => Math.round(x0 + ((x1 - x0) * i) / 4))
  const tickLabel = n => {
    const d = new Date(n * 86400000)
    return (x1 - x0 > 400)
      ? d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' })
      : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
  }

  const onMove = e => {
    if (!pts.length) return
    const b = e.currentTarget.getBoundingClientRect()
    const n = x0 + ((e.clientX - b.left - ml) / plotW) * (x1 - x0)
    let best = 0
    pts.forEach((p, i) => { if (Math.abs(p.n - n) < Math.abs(pts[best].n - n)) best = i })
    setHov(best)
  }
  const hp = hov != null ? pts[hov] : null

  if (!pts.length) return <div className="empty small">no entries in this range</div>
  return (
    <div className="chart-wrap" onPointerLeave={() => setHov(null)}>
      <svg width={width} height={H} role="img" aria-label={`${label} over time`} onPointerMove={onMove} onPointerDown={onMove}>
        {ticks.map(v => (
          <g key={v}>
            <line x1={ml} x2={width - mr} y1={Y(v)} y2={Y(v)} className="ch-grid" />
            <text x={ml - 6} y={Y(v) + 3} textAnchor="end" className="ch-tick">{fmt(v, true)}</text>
          </g>
        ))}
        {xticks.map((n, i) => (
          <text key={n} x={X(n)} y={H - 6} textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'} className="ch-tick">{tickLabel(n)}</text>
        ))}
        {area && <path d={area} className="ch-area" />}
        <path d={line} className="ch-line" />
        {dots && pts.map(p => <circle key={p.date} cx={X(p.n)} cy={Y(p.v)} r="3" className="ch-dot" />)}
        {hp && <line x1={X(hp.n)} x2={X(hp.n)} y1={mt} y2={mt + plotH} className="ch-cross" />}
        <circle cx={X((hp || last).n)} cy={Y((hp || last).v)} r={hp ? 5 : 4} className="ch-end" />
      </svg>
      {hp && (
        <div className="tip small" style={{ left: Math.min(width - 150, Math.max(0, X(hp.n) + 10)), top: 0 }}>
          <div className="tip-head"><span>{fmtDate(hp.date, true)}</span></div>
          <div className="tip-row"><i /><strong>{fmt(hp.v)}</strong><span>{label}</span></div>
        </div>
      )}
    </div>
  )
}
