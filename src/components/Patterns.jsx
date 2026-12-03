import { useMemo, useState } from 'react'
import { SLOTS, dateRange, parseISO } from '../utils/time.js'
import { useWidth } from '../utils/chart.js'
import { filterColor, filterLabel, makeMatcher } from '../utils/filter.js'
import FilterSelect from './FilterSelect.jsx'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const hourLabel = h => `${String(h).padStart(2, '0')}:00`
const pct = p => `${Math.round(p * 100)}%`

// "When do you do things?" For one genre or category: a weekday × hour grid. Each cell is the share of the time you logged at that
// weekday and hour that went to it, over the period chosen in Stats. Darker = more of that hour is usually spent on it.
export default function Patterns({ genres, lookup, days, range }) {
  const [pick, setPick] = useState(null)               // null = start with the genre you spent the most time on
  const [hov, setHov] = useState(null)
  const [ref, width] = useWidth()

  const dates = useMemo(() => dateRange(range.start, range.end), [range])
  const topGenre = useMemo(() => {
    const t = {}
    for (const d of dates) for (const id of days[d]?.slots || []) if (id && lookup[id]) t[lookup[id].genreId] = (t[lookup[id].genreId] || 0) + 1
    const best = Object.entries(t).sort((a, b) => b[1] - a[1])[0]
    return best ? 'g:' + best[0] : ''
  }, [dates, days, lookup])
  const filter = pick ?? topGenre
  const match = useMemo(() => makeMatcher(filter, lookup), [filter, lookup])

  const grid = useMemo(() => {
    const num = Array.from({ length: 7 }, () => Array(24).fill(0)), den = Array.from({ length: 7 }, () => Array(24).fill(0))
    let hit = 0, all = 0
    if (match) for (const d of dates) {
      const slots = days[d]?.slots
      if (!slots) continue
      const dow = (parseISO(d).getDay() + 6) % 7
      for (let i = 0; i < SLOTS; i++) {
        const id = slots[i]
        if (!id) continue
        den[dow][i >> 1]++; all++
        if (match(id)) { num[dow][i >> 1]++; hit++ }
      }
    }
    const frac = num.map((row, r) => row.map((n, h) => (den[r][h] ? n / den[r][h] : 0)))
    let peak = null
    frac.forEach((row, r) => row.forEach((f, h) => { if (den[r][h] >= 4 && f > 0 && (!peak || f > peak.f)) peak = { r, h, f } }))   // need a few samples before calling it a pattern
    return { num, den, frac, hit, all, peak, max: Math.max(0, ...frac.flat()) }
  }, [match, dates, days])

  const color = filterColor(filter, genres, lookup)
  const lab = 34, top = 16, cw = Math.max(12, Math.min(34, Math.floor((width - lab - 2) / 24))), rh = 26
  const W = lab + cw * 24 + 2, H = top + rh * 7 + 4
  const h = hov && grid.den[hov.r][hov.h] ? hov : null

  return (
    <section className="card patterns">
      <div className="patterns-head">
        <FilterSelect genres={genres} value={filter} onChange={setPick} allLabel="" label="When do I do" />
        <span className="dim">{range.label}</span>
      </div>
      {grid.all === 0 ? <div className="empty small">No time logged in this period.</div> : (
        <>
          <div ref={ref} className="chart-wrap" onPointerLeave={() => setHov(null)}>
            <svg width={W} height={H} role="img" aria-label={`When you spend time on ${filterLabel(filter, genres)}, by weekday and hour`}>
              {Array.from({ length: 24 }, (_, hr) => (hr % 3 === 0 && <text key={hr} x={lab + hr * cw + 2} y={11} className="ch-tick">{hr}</text>))}
              {DOW.map((d, r) => (
                <g key={d}>
                  <text x={lab - 6} y={top + r * rh + rh / 2 + 3} textAnchor="end" className="ch-tick">{d}</text>
                  {Array.from({ length: 24 }, (_, hr) => {
                    const n = grid.den[r][hr], f = grid.frac[r][hr]
                    const op = n ? 0.1 + 0.9 * (grid.max ? f / grid.max : 0) : 0
                    return (
                      <g key={hr} onPointerEnter={() => setHov({ r, h: hr })} onPointerDown={() => setHov({ r, h: hr })}>
                        <rect x={lab + hr * cw + 1} y={top + r * rh + 1} width={cw - 2} height={rh - 2} rx="3" className="pt-empty" />
                        {n > 0 && <rect x={lab + hr * cw + 1} y={top + r * rh + 1} width={cw - 2} height={rh - 2} rx="3" fill={color} opacity={op}
                          data-share={f.toFixed(3)} className={'pt-cell' + (h && h.r === r && h.h === hr ? ' on' : '')} />}
                      </g>
                    )
                  })}
                </g>
              ))}
            </svg>
            {h && (
              <div className="tip" style={{ left: Math.min(Math.max(0, W - 200), lab + h.h * cw + cw), top: top + h.r * rh + rh + 4 }}>
                <div className="tip-head"><span>{DOW[h.r]} {hourLabel(h.h)}–{hourLabel((h.h + 1) % 24)}</span><strong>{pct(grid.frac[h.r][h.h])}</strong></div>
                <div className="tip-row"><span>{grid.num[h.r][h.h] / 2}h of {grid.den[h.r][h.h] / 2}h logged then</span></div>
              </div>
            )}
          </div>
          <div className="pt-legend"><span>less</span><i style={{ background: `linear-gradient(90deg, ${color}1a, ${color})` }} /><span>more (up to {pct(grid.max)} of an hour)</span></div>
          <p className="pt-note">
            {grid.peak ? <>Most often: <b>{DOW[grid.peak.r]} {hourLabel(grid.peak.h)}</b> ({pct(grid.peak.f)} of the time you logged then). </> : null}
            <b>{Math.round(grid.hit) / 2}h</b> on {filterLabel(filter, genres)} · {pct(grid.all ? grid.hit / grid.all : 0)} of the {Math.round(grid.all) / 2}h logged in this period.
          </p>
        </>
      )}
    </section>
  )
}
