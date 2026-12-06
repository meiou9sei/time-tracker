import { useMemo, useState } from 'react'
import { addDays, today } from '../utils/time.js'
import { useWidth } from '../utils/chart.js'
import LineChart from './LineChart.jsx'

const fmtNum = v => (Number.isInteger(v) ? v.toLocaleString('en-US') : (Math.round(v * 100) / 100).toLocaleString('en-US'))
// One chart per Number field. Happiness is pinned to 1–10; "subs" isn't smoothed (it's a running total).
const metricsFor = fields => fields.filter(f => f.type === 'number').map(f => ({
  key: f.id, label: f.name, fmt: fmtNum, yFixed: f.id === 'happiness' ? [1, 10] : undefined, smoothable: f.id !== 'subs',
}))
const RANGES = [['30', '30 days'], ['90', '90 days'], ['year', 'Year'], ['all', 'All']]

function rolling(points, days = 7) {
  const ms = days * 86400000
  const t = p => new Date(p.date + 'T00:00:00').getTime()
  return points.map(p => {
    const win = points.filter(q => t(q) <= t(p) && t(q) > t(p) - ms)
    return { date: p.date, v: win.reduce((a, q) => a + q.v, 0) / win.length }
  })
}

function Card({ metric, points, domain, width, smooth }) {
  const data = useMemo(() => (smooth && metric.smoothable ? rolling(points) : points), [points, smooth, metric])
  const inRange = points.filter(p => p.date >= domain[0] && p.date <= domain[1])
  const first = inRange[0], last = inRange[inRange.length - 1]
  const delta = first && last && inRange.length > 1 ? last.v - first.v : null
  const avg = inRange.length ? inRange.reduce((a, p) => a + p.v, 0) / inRange.length : null
  return (
    <section className="card trend">
      <div className="trend-head">
        <div>
          <h3>{metric.label}</h3>
          <strong className="trend-val">{last ? metric.fmt(last.v) : '—'}</strong>
        </div>
        <div className="trend-meta">
          {delta != null && <span>{delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {metric.fmt(Math.abs(delta))} since {first.date.slice(5)}</span>}
          {avg != null && <span>avg {metric.fmt(avg)}</span>}
          <span>{inRange.length} entr{inRange.length === 1 ? 'y' : 'ies'}</span>
        </div>
      </div>
      <LineChart points={data} domain={domain} yFixed={metric.yFixed} fmt={metric.fmt} width={width} label={metric.label} />
    </section>
  )
}

export default function Trends({ days, viewYear, fields, startDate }) {
  const metrics = useMemo(() => metricsFor(fields), [fields])
  const [range, setRange] = useState('90')
  const [smooth, setSmooth] = useState(false)
  const [ref, w] = useWidth()
  const thisYear = new Date().getFullYear()

  const series = useMemo(() => {
    const out = {}
    metrics.forEach(m => {
      out[m.key] = Object.keys(days).sort()
        .map(d => ({ date: d, v: parseFloat(days[d][m.key]) })).filter(p => !isNaN(p.v))
    })
    return out
  }, [days, metrics])

  const domain = useMemo(() => {
    const dates = Object.keys(days).sort()
    const inYear = dates.filter(d => d.startsWith(String(viewYear)))
    const end = viewYear === thisYear ? today() : (inYear[inYear.length - 1] || `${viewYear}-12-31`)
    if (range === '30') return [addDays(end, -29), end]
    if (range === '90') return [addDays(end, -89), end]
    if (range === 'year') {
      const y0 = startDate && startDate.startsWith(String(viewYear)) ? startDate : `${viewYear}-01-01`
      return [y0, viewYear === thisYear ? today() : `${viewYear}-12-31`]
    }
    return [dates[0] || end, dates[dates.length - 1] || end]
  }, [range, days, viewYear, thisYear, startDate])

  // two columns where there's room; each chart gets half the width
  const cols = w >= 760 ? 2 : 1
  const cardW = Math.floor((w - (cols - 1) * 12) / cols) - 26

  return (
    <div className="trends">
      <div className="stats-controls">
        <div className="seg">{RANGES.map(([k, l]) => <button key={k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>)}</div>
        <label className="check"><input type="checkbox" checked={smooth} onChange={e => setSmooth(e.target.checked)} /> 7-day average</label>
        <span className="dim">{domain[0]} → {domain[1]}</span>
      </div>
      <div ref={ref} className="trend-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {w > 0 && metrics.length === 0 && <div className="empty">No Number fields yet. Add one in Settings → Day fields.</div>}
        {w > 0 && metrics.map(m => <Card key={m.key} metric={m} points={series[m.key]} domain={domain} width={Math.max(160, cardW)} smooth={smooth} />)}
      </div>
    </div>
  )
}
