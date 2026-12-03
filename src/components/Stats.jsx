import { useMemo, useState } from 'react'
import Recap from './Recap.jsx'
import Patterns from './Patterns.jsx'
import { exportStats } from '../utils/image.js'
import { addDays, dayName, today } from '../utils/time.js'
import { niceStep, useWidth } from '../utils/chart.js'
import { MODES, aggregate, anchorForYear, bucketsFor, chartTitle, kindFor, rangeFor, shiftAnchor } from '../utils/stats.js'

const fmtH = slots => `${Math.round(slots * 5) / 10}h`      // slots are 30 min
const pct = p => `${Math.round(p * 100)}%`

// stacked columns: time on x, hours on y, one segment per genre/category
function StackedColumns({ buckets, shown, width }) {
  const [hov, setHov] = useState(null)
  const H = 230, ml = 34, mr = 4, mt = 8, mb = 22
  const plotW = Math.max(100, width - ml - mr), plotH = H - mt - mb
  const maxH = Math.max(1, ...buckets.map(b => b.total)) / 2
  const step = niceStep(maxH / 4)
  const top = Math.max(step, Math.ceil(maxH / step) * step)
  const ticks = []
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(v)
  const y = v => mt + plotH - (v / top) * plotH
  const band = plotW / buckets.length
  const bw = Math.max(2, Math.min(24, band - 3))
  const every = Math.max(1, Math.ceil(26 / band))

  const hb = hov != null ? buckets[hov] : null
  const tipX = hov != null ? Math.min(width - 190, Math.max(0, ml + band * (hov + 0.5) + 12)) : 0

  return (
    <div className="chart-wrap" onPointerLeave={() => setHov(null)}>
      <svg width={width} height={H} role="img" aria-label="Hours per period, stacked by category">
        {ticks.map(v => (
          <g key={v}>
            <line x1={ml} x2={width - mr} y1={y(v)} y2={y(v)} className="ch-grid" />
            <text x={ml - 6} y={y(v) + 3} textAnchor="end" className="ch-tick">{v}</text>
          </g>
        ))}
        {buckets.map((b, i) => {
          const cx = ml + band * (i + 0.5)
          const x = cx - bw / 2
          let cum = 0
          const segs = shown.filter(s => b.vals.get(s.key))
          return (
            <g key={b.key}>
              {hov === i && <rect x={ml + band * i} y={mt} width={band} height={plotH} className="ch-hover" />}
              {segs.map((s, si) => {
                const v = b.vals.get(s.key) / 2
                const y1 = y(cum + v), y0 = y(cum)
                cum += v
                const h = Math.max(1, y0 - y1 - 2), yy = y1 + 1
                const last = si === segs.length - 1
                const r = last ? Math.min(4, h, bw / 2) : 0
                const d = `M${x},${yy + h} L${x},${yy + r} Q${x},${yy} ${x + r},${yy} L${x + bw - r},${yy} Q${x + bw},${yy} ${x + bw},${yy + r} L${x + bw},${yy + h} Z`
                return <path key={s.key} d={d} fill={s.color} />
              })}
              {i % every === 0 && <text x={cx} y={H - 6} textAnchor="middle" className="ch-tick">{b.label}</text>}
              <rect x={ml + band * i} y={mt} width={band} height={plotH + mb} fill="transparent" tabIndex={0}
                onPointerEnter={() => setHov(i)} onPointerMove={() => setHov(i)} onFocus={() => setHov(i)} onBlur={() => setHov(null)} />
            </g>
          )
        })}
      </svg>
      {hb && hb.total > 0 && (
        <div className="tip" style={{ left: tipX, top: 4 }}>
          <div className="tip-head"><span>{hb.label}</span><strong>{fmtH(hb.total)}</strong></div>
          {[...shown].reverse().filter(s => hb.vals.get(s.key)).map(s => (
            <div key={s.key} className="tip-row">
              <i style={{ background: s.color }} /><strong>{fmtH(hb.vals.get(s.key))}</strong><span>{s.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// donut + ranked bars (the bars double as the legend)
function Breakdown({ series, shown, shownKeys, tracked }) {
  const [hk, setHk] = useState(null)
  const R = 70, SW = 26, C = 2 * Math.PI * R, GAP = 2
  let acc = 0
  const arcs = shown.map(s => { const len = (s.total / tracked) * C; const a = { s, len, start: acc }; acc += len; return a })
  const hovered = hk && shown.find(s => s.key === hk)
  const kOf = key => (shownKeys.has(key) ? key : 'other')
  const max = series[0]?.total || 1

  return (
    <div className="breakdown">
      <svg width="190" height="190" viewBox="0 0 190 190" role="img" aria-label="Share of tracked time" onPointerLeave={() => setHk(null)}>
        <g transform="rotate(-90 95 95)">
          {arcs.map(({ s, len, start }) => {
            const l = Math.max(0.5, len - GAP)
            return (
              <circle key={s.key} cx="95" cy="95" r={R} fill="none" stroke={s.color}
                strokeWidth={hk === s.key ? SW + 6 : SW} strokeDasharray={`${l} ${C - l}`} strokeDashoffset={-(start + GAP / 2)}
                opacity={hk && hk !== s.key ? 0.45 : 1} onPointerEnter={() => setHk(s.key)} />
            )
          })}
        </g>
        <text x="95" y={hovered ? 88 : 98} textAnchor="middle" className="donut-big">{fmtH(hovered ? hovered.total : tracked)}</text>
        <text x="95" y="114" textAnchor="middle" className="donut-sub">{hovered ? pct(hovered.pct) : 'tracked'}</text>
      </svg>
      <div className="ranked">
        {series.map(s => (
          <div key={s.key} className={'rank-row' + (hk === kOf(s.key) ? ' is-hot' : '')} onPointerEnter={() => setHk(kOf(s.key))} onPointerLeave={() => setHk(null)}>
            <i className="rk-sw" style={{ background: s.color }} />
            <span className="rk-name">{s.name}</span>
            <span className="rk-bar"><b style={{ width: `${(s.total / max) * 100}%`, background: s.color }} /></span>
            <span className="rk-val"><strong>{fmtH(s.total)}</strong> {pct(s.pct)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function DataTable({ series, buckets }) {
  const bySeries = key => buckets.map(b => b.vals.get(key) || 0)
  return (
    <div className="stat-table">
      <table>
        <thead><tr><th>Item</th><th>Total</th><th>%</th>{buckets.map(b => <th key={b.key}>{b.label}</th>)}</tr></thead>
        <tbody>
          {series.map(s => {
            const row = buckets.map(b => b.rawVals?.get(s.key) ?? 0)
            return (
              <tr key={s.key}>
                <td><i className="rk-sw" style={{ background: s.color }} /> {s.name}</td>
                <td>{fmtH(s.total)}</td><td>{pct(s.pct)}</td>
                {(s.key === 'other' ? bySeries(s.key) : row).map((v, i) => <td key={i}>{v ? fmtH(v) : ''}</td>)}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default function Stats({ genres, lookup, days, viewYear, fields, startDate, reflections, setReflection }) {
  const [mode, setMode] = useState('month')
  const [anchor, setAnchor] = useState(() => anchorForYear(viewYear, days, startDate))
  const [level, setLevel] = useState('genre')
  const [view, setView] = useState('charts')
  const [chartRef, chartW] = useWidth()

  const [custom, setCustom] = useState(null)       // { start, end } for the Custom range; filled in from what you were looking at the first time you pick Custom
  const range = useMemo(() => rangeFor(mode, anchor, days, startDate, custom), [mode, anchor, days, startDate, custom])
  const changeMode = m => {
    if (m === 'custom' && !custom) setCustom({ start: range.start, end: range.end })
    if (m === 'day' && range.start <= today() && today() <= range.end) setAnchor(today())      // looking at a period that includes today: show today
    setMode(m)
  }
  // keep the custom range in order: moving the start past the end drags the end along, and the other way round
  const setCustomStart = v => v && setCustom(c => ({ start: v, end: c.end < v ? v : c.end }))
  const setCustomEnd = v => v && setCustom(c => ({ start: c.start > v ? v : c.start, end: v }))
  const lastDays = n => setCustom({ start: addDays(today(), -(n - 1)), end: today() })
  const floor = useMemo(() => startDate || Object.keys(days).sort()[0] || '', [days, startDate])   // earliest day that can count as "not logged"
  const agg = useMemo(() => aggregate({ genres, lookup, days, buckets: bucketsFor(mode, range), level, floor }), [genres, lookup, days, mode, range, level, floor])

  // the table needs per-item values for every item, not only the folded top 8
  const tableBuckets = useMemo(() => {
    const bks = bucketsFor(mode, range)
    return agg.buckets.map((b, i) => {
      const rawVals = new Map()
      const [from, to] = bks[i].slots || [0, 47]                  // an hour bucket covers just its two half-hours
      for (const d of bks[i].dates) for (const id of (days[d]?.slots || []).slice(from, to + 1)) {
        if (!id) continue
        const c = lookup[id]
        const key = !c ? '?' : level === 'genre' ? c.genreId : id
        rawVals.set(key, (rawVals.get(key) || 0) + 1)
      }
      return { ...b, rawVals }
    })
  }, [agg, mode, range, days, lookup, level])

  const seg = (opts, val, set) => (
    <div className="seg">{opts.map(([k, label]) => <button key={k} className={val === k ? 'on' : ''} onClick={() => set(k)}>{label}</button>)}</div>
  )
  const top = agg.series[0]
  const kind = kindFor(mode, range)
  const unit = chartTitle(kind)
  const saveImage = () => exportStats({
    title: `${range.label} · Time use`, subtitle: `${level === 'genre' ? 'By genre' : 'By category'} · ${agg.daysLogged} days logged`, unit, agg,
    kpis: [
      { label: 'tracked', value: fmtH(agg.tracked) },
      { label: 'not logged yet', value: fmtH(agg.unlogged) },
      { label: `top ${level === 'genre' ? 'genre' : 'category'}`, value: top ? `${top.name} · ${pct(top.pct)}` : '—' },
      { label: 'avg happiness', value: agg.avgHappy == null ? '—' : agg.avgHappy.toFixed(1) },
    ],
  })

  return (
    <div className="stats">
      <div className="stats-controls">
        {seg(MODES, mode, changeMode)}
        {mode === 'day' && (
          <div className="stepper">
            <button onClick={() => setAnchor(shiftAnchor(mode, anchor, -1))} aria-label="Previous day">‹</button>
            <input type="date" className="date-in" value={anchor} onChange={e => e.target.value && setAnchor(e.target.value)} aria-label="Day" />
            <span className="dim">{dayName(anchor).slice(0, 3)}</span>
            <button onClick={() => setAnchor(shiftAnchor(mode, anchor, 1))} aria-label="Next day">›</button>
            <button onClick={() => setAnchor(anchorForYear(viewYear, days, startDate))}>now</button>
          </div>
        )}
        {mode === 'custom' && custom && (
          <div className="stepper custom-range">
            <label>From <input type="date" className="date-in" value={custom.start} onChange={e => setCustomStart(e.target.value)} aria-label="From date" /></label>
            <label>to <input type="date" className="date-in" value={custom.end} onChange={e => setCustomEnd(e.target.value)} aria-label="To date" /></label>
            <span className="presets">{[7, 30, 90].map(n => <button key={n} onClick={() => lastDays(n)}>last {n} days</button>)}</span>
          </div>
        )}
        {(mode === 'week' || mode === 'month' || mode === 'year') && (
          <div className="stepper">
            <button onClick={() => setAnchor(shiftAnchor(mode, anchor, -1))}>‹</button>
            <b>{range.label}</b>
            <button onClick={() => setAnchor(shiftAnchor(mode, anchor, 1))}>›</button>
            <button onClick={() => setAnchor(anchorForYear(viewYear, days, startDate))}>now</button>
          </div>
        )}
        {seg([['genre', 'Genres'], ['category', 'Categories']], level, setLevel)}
        {seg([['charts', 'Charts'], ['patterns', 'When'], ['recap', 'Recap'], ['table', 'Table']], view, setView)}
        {view === 'charts' && agg.tracked > 0 && <button onClick={saveImage}>📷 Save image</button>}
      </div>

      <div className="kpis">
        <div className="kpi"><span>tracked</span><strong>{fmtH(agg.tracked)}</strong></div>
        <div className="kpi"><span>not logged yet</span><strong>{fmtH(agg.unlogged)}</strong></div>
        <div className="kpi"><span>top {level === 'genre' ? 'genre' : 'category'}</span><strong className="kpi-sm">{top ? `${top.name} · ${pct(top.pct)}` : '—'}</strong></div>
        {fields.some(f => f.id === 'happiness' && f.type === 'number') && <div className="kpi"><span>avg happiness</span><strong>{agg.avgHappy == null ? '—' : agg.avgHappy.toFixed(1)}</strong></div>}
      </div>

      {agg.tracked === 0 ? <div className="empty">No time logged in this period.</div> : view === 'table' ? (
        <DataTable series={agg.series} buckets={tableBuckets} />
      ) : view === 'patterns' ? (
        <Patterns genres={genres} lookup={lookup} days={days} range={range} />
      ) : view === 'recap' ? (
        <Recap mode={mode} anchor={anchor} range={range} genres={genres} lookup={lookup} days={days} fields={fields} startDate={startDate} floor={floor} reflections={reflections} setReflection={setReflection} />
      ) : (
        <>
          <section className="card">
            <h3>{unit}</h3>
            <div ref={chartRef}>{chartW > 0 && <StackedColumns buckets={agg.buckets} shown={agg.shown} width={chartW} />}</div>
            <div className="legend">{agg.shown.map(s => <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>)}</div>
          </section>
          <section className="card">
            <h3>Where the time went</h3>
            <Breakdown series={agg.series} shown={agg.shown} shownKeys={agg.shownKeys} tracked={agg.tracked} />
          </section>
        </>
      )}
    </div>
  )
}
