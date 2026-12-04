import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SLOTS, dateRange, dayName, slotLabel, shortDate } from '../utils/time.js'
import { getCell } from '../utils/cells.js'
import { paintHeat, yearLayout } from '../utils/heat.js'
import { mondayOf, monthKey, weekKey, yearKey } from '../utils/reflect.js'
import { exportYear } from '../utils/image.js'
import HabitHeat from './HabitHeat.jsx'
import FilterSelect from './FilterSelect.jsx'
import { filterLabel, makeMatcher } from '../utils/filter.js'

const LAB = 34, LANES = 500
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const monthName = (year, m) => new Date(year, m, 1).toLocaleDateString('en-US', { month: 'long' })

// Whole year at a glance: one row per day, one cell per half hour. View-only on purpose (cells
// are only a few px tall); click one to open it in the Grid. On every screen size, the space to the
// right holds a reflection box per month and a small note per week.
export default function YearView({ genres, lookup, days, onOpen, viewYear, startDate, reflections, setReflection, fields, jumpYear }) {
  const [year, setYear] = useState(jumpYear ?? viewYear)
  const [hover, setHover] = useState(null)
  const [pin, setPin] = useState(null)
  const [view, setView] = useState('time')     // 'time' (the half-hour heatmap) | 'habits' (day fields as calendar heatmaps)
  const [filter, setFilter] = useState('')       // '' | 'g:3' | 'c:3.1': show only that genre/category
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
  const match = useMemo(() => makeMatcher(filter, lookup), [filter, lookup])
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
    if (!c) return                              // on the Habits view there's no canvas
    c.width = gw * dpr; c.height = H * dpr
    const g = c.getContext('2d')
    g.scale(dpr, dpr)
    const css = getComputedStyle(document.documentElement)
    paintHeat(g, { dates, rowY, cw, rh, lab: LAB, days, lookup, startDate, year,
      empty: css.getPropertyValue('--cell').trim() || '#2a2a32', dim: css.getPropertyValue('--dim').trim() || '#888', hourStep: cw >= 8 ? 3 : 6, match })
  }, [gw, H, dates, rowY, cw, rh, days, lookup, year, startDate, match, view])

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
  const summary = useMemo(() => {                // hours on the filter vs everything logged this year
    if (!match) return null
    let hit = 0, all = 0
    for (const d of dates) for (const id of days[d]?.slots || []) if (id) { all++; if (match(id)) hit++ }
    return { hours: hit / 2, pct: all ? hit / all : 0 }
  }, [match, dates, days])
  const noteField = fields?.find(f => f.id === 'notes')                       // the built-in daily Notes field
  const dayText = cur && noteField ? String(days[date]?.[noteField.id] ?? '').trim() : ''

  return (
    <div className="yearview" ref={outer}>
      <div className="grid-toolbar">
        <button onClick={() => { setYear(y => y - 1); setPin(null) }}>‹</button>
        <h2>{year}</h2>
        <button onClick={() => { setYear(y => y + 1); setPin(null) }}>›</button>
        <span className="year-views" role="group" aria-label="Show">
          <button className={view === 'time' ? 'on' : ''} onClick={() => setView('time')}>Time</button>
          <button className={view === 'habits' ? 'on' : ''} onClick={() => setView('habits')}>Habits</button>
        </span>
        {view === 'time' && <button className="tools" onClick={() => exportYear({ year, dates, days, lookup, genres, startDate, reflections, match, filterText: filter ? filterLabel(filter, genres) : '' })}>📷 Save image</button>}
      </div>
      {view === 'time' && <div className="year-filter">
        <FilterSelect genres={genres} value={filter} onChange={setFilter} />
        {summary && <span className="year-filter-note"><b>{Math.round(summary.hours * 10) / 10}h</b> on {filterLabel(filter, genres)} in {year} · {Math.round(summary.pct * 100)}% of logged time <button onClick={() => setFilter('')}>clear</button></span>}
      </div>}

      <details className="year-reflect" open={!!R(yearKey(year))}>
        <summary>Year reflection {R(yearKey(year)) && '✎'}</summary>
        <textarea rows={3} value={R(yearKey(year))} onChange={e => setReflection(yearKey(year), e.target.value)} placeholder={`How was ${year} overall?`} />
      </details>

      {view === 'habits' && <HabitHeat year={year} dates={dates} days={days} fields={fields || []} startDate={startDate} onOpen={date => onOpen(date, 0)} />}

      {view === 'time' && <>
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
        <div className="yr-l3" title={dayText || undefined}>{dayText ? `📝 ${dayText}` : ''}</div>
      </div>

      {!wide && <div className="year-scroll-hint">Month reflections and week notes are to the right: scroll sideways ⟶</div>}
      <div className="year-scroll">
      <div className="year-body">
        <div className="year-canvas" style={{ width: gw }}>
          <canvas ref={cv} style={{ width: gw, height: H }}
            onPointerMove={e => e.pointerType === 'mouse' && setHover(hit(e))}
            onPointerLeave={() => setHover(null)}
            onClick={e => { const h = hit(e); if (h) setPin(h) }}
            onDoubleClick={e => { const h = hit(e); if (h) onOpen(dates[h.r], h.c) }} />
          {cur && <div className="year-cursor" style={{ left: LAB + cur.c * cw - 1, top: rowY[cur.r] - 1, width: cw + 1, height: rh + 1 }} />}
        </div>

        {(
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
      </div>

      <div className="legend">{genres.map(g => (
        <button key={g.id} className={'legend-chip' + (filter === 'g:' + g.id ? ' on' : '')} title="Show only this genre (click again to clear)"
          onClick={() => setFilter(f => (f === 'g:' + g.id ? '' : 'g:' + g.id))}><i style={{ background: g.color }} />{g.id} {g.name}</button>
      ))}</div>
      </>}
    </div>
  )
}
