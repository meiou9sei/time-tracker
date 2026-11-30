import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SLOTS, dateRange, dayName, slotLabel, shortDate } from '../utils/time.js'
import { getCell } from '../utils/cells.js'
import { paintHeat, yearLayout } from '../utils/heat.js'
import { mondayOf, monthKey, weekKey, yearKey } from '../utils/reflect.js'
import { exportYear } from '../utils/image.js'

const LAB = 34, LANES = 500
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const monthName = (year, m) => new Date(year, m, 1).toLocaleDateString('en-US', { month: 'long' })

// Whole year at a glance: one row per day, one cell per half hour. View-only on purpose (cells
// are only a few px tall); click one to open it in the Grid. On wide screens the space to the
// right holds a reflection box per month and a small note per week.
export default function YearView({ genres, lookup, days, onOpen, viewYear, startDate, reflections, setReflection }) {
  const [year, setYear] = useState(viewYear)
  const [hover, setHover] = useState(null)
  const [pin, setPin] = useState(null)
  const [w, setW] = useState(900)
  const outer = useRef(), cv = useRef()

  useLayoutEffect(() => {
    const el = outer.current
    setW(el.clientWidth)
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const dates = useMemo(() => dateRange(`${year}-01-01`, `${year}-12-31`), [year])
  const wide = w >= LAB + SLOTS * 8 + LANES
  const cw = wide ? clamp(Math.floor((w - LANES - LAB) / SLOTS), 8, 16) : clamp(Math.floor((w - LAB) / SLOTS), 3, 16)
  const rh = wide ? clamp(Math.round(cw * 0.62), 5, 9) : clamp(Math.round(cw * 0.6), 3, 8)
  const gw = LAB + SLOTS * cw
  const { rowY, H } = useMemo(() => yearLayout(dates, rh), [dates, rh])

  const spans = useMemo(() => {
    const months = [], weeks = []
    let m = null, wk = null
    dates.forEach((d, i) => {
      const mk = d.slice(0, 7)
      if (!m || m.key !== mk) { m = { key: mk, month: +d.slice(5, 7) - 1, first: i, last: i }; months.push(m) } else m.last = i
      const wkey = mondayOf(d)
      if (!wk || wk.key !== wkey) { wk = { key: wkey, first: i, last: i }; weeks.push(wk) } else wk.last = i
    })
    return { months, weeks }
  }, [dates])

  useEffect(() => {
    const c = cv.current, dpr = window.devicePixelRatio || 1
    c.width = gw * dpr; c.height = H * dpr
    const g = c.getContext('2d')
    g.scale(dpr, dpr)
    const css = getComputedStyle(document.documentElement)
    paintHeat(g, { dates, rowY, cw, rh, lab: LAB, days, lookup, startDate, year,
      empty: css.getPropertyValue('--cell').trim() || '#2a2a32', dim: css.getPropertyValue('--dim').trim() || '#888', hourStep: cw >= 8 ? 3 : 6 })
  }, [gw, H, dates, rowY, cw, rh, days, lookup, year, startDate])

  const hit = e => {
    const b = cv.current.getBoundingClientRect()
    const x = e.clientX - b.left, y = e.clientY - b.top
    const c = Math.floor((x - LAB) / cw)
    if (c < 0 || c >= SLOTS) return null
    let lo = 0, hi = dates.length - 1, r = -1
    while (lo <= hi) { const m = (lo + hi) >> 1; if (rowY[m] <= y) { r = m; lo = m + 1 } else hi = m - 1 }
    return r >= 0 && y < rowY[r] + rh ? { r, c } : null
  }

  const cur = hover || pin
  const date = cur && dates[cur.r]
  const id = cur ? days[date]?.slots[cur.c] : ''
  const cat = id && lookup[id]
  const noteText = cur ? getCell(days[date], '#' + cur.c) : ''
  const R = k => reflections[k] || ''

  return (
    <div className="yearview" ref={outer}>
      <div className="grid-toolbar">
        <button onClick={() => { setYear(y => y - 1); setPin(null) }}>‹</button>
        <h2>{year}</h2>
        <button onClick={() => { setYear(y => y + 1); setPin(null) }}>›</button>
        <button className="tools" onClick={() => exportYear({ year, dates, days, lookup, genres, startDate, reflections })}>📷 Save image</button>
      </div>

      <details className="year-reflect" open={!!R(yearKey(year))}>
        <summary>Year reflection {R(yearKey(year)) && '✎'}</summary>
        <textarea rows={3} value={R(yearKey(year))} onChange={e => setReflection(yearKey(year), e.target.value)} placeholder={`How was ${year} overall?`} />
      </details>

      <div className="year-read">
        <div className="yr-l1">
          {cur ? (
            <>
              <span className="yr-when">{dayName(date).slice(0, 3)} {date} · {slotLabel(cur.c)}</span>
              {id ? <span className="year-cat"><i style={{ background: cat?.color || '#777' }} />{id} {cat?.name || ''}</span> : <span className="dim">nothing logged</span>}
              <button onClick={() => onOpen(date, cur.c)}>Open in grid ›</button>
            </>
          ) : <span className="dim">view only · hover or tap a cell, then open it in the Grid to edit</span>}
        </div>
        <div className="yr-l2">{noteText ? `💬 ${noteText}` : ''}</div>
      </div>

      <div className="year-body">
        <div className="year-canvas" style={{ width: gw }}>
          <canvas ref={cv} style={{ width: gw, height: H }}
            onPointerMove={e => e.pointerType === 'mouse' && setHover(hit(e))}
            onPointerLeave={() => setHover(null)}
            onClick={e => { const h = hit(e); if (h) setPin(h) }}
            onDoubleClick={e => { const h = hit(e); if (h) onOpen(dates[h.r], h.c) }} />
          {cur && <div className="year-cursor" style={{ left: LAB + cur.c * cw - 1, top: rowY[cur.r] - 1, width: cw + 1, height: rh + 1 }} />}
        </div>

        {wide && (
          <div className="year-lanes" style={{ height: H }}>
            <div className="lane-title mo">Month reflection</div>
            <div className="lane-title wk">Week notes</div>
            {spans.months.map(m => (
              <textarea key={m.key} className="mo-note" value={R('m:' + m.key)} onChange={e => setReflection('m:' + m.key, e.target.value)}
                placeholder={`${monthName(year, m.month)} — how did it go?`} style={{ top: rowY[m.first], height: rowY[m.last] + rh - rowY[m.first] - 4 }} />
            ))}
            {spans.weeks.map(wk => (
              <textarea key={wk.key} className="wk-note" value={R('w:' + wk.key)} onChange={e => setReflection('w:' + wk.key, e.target.value)}
                placeholder={`week of ${shortDate(wk.key)}`} title={`Week of ${wk.key}`}
                style={{ top: rowY[wk.first], height: Math.max(20, rowY[wk.last] + rh - rowY[wk.first] - 3) }} />
            ))}
          </div>
        )}
      </div>

      {!wide && (
        <details className="year-reflect">
          <summary>Month reflections</summary>
          {spans.months.map(m => (
            <label key={m.key} className="field"><span>{monthName(year, m.month)}</span>
              <textarea rows={2} value={R('m:' + m.key)} onChange={e => setReflection('m:' + m.key, e.target.value)} />
            </label>
          ))}
        </details>
      )}

      <div className="legend">{genres.map(g => <span key={g.id}><i style={{ background: g.color }} />{g.id} {g.name}</span>)}</div>
    </div>
  )
}
