import { useMemo, useState } from 'react'
import { habitCell, habitSummary, habitText, numberRange } from '../utils/habits.js'
import { dayName, today } from '../utils/time.js'

// Year view → Habits: a calendar heatmap (weeks across, Monday to Sunday down) for each day field.
export default function HabitHeat({ year, dates, days, fields, startDate, onOpen }) {
  const [pick, setPick] = useState('all')
  const [cur, setCur] = useState(null)             // { date, fid }
  const off = (new Date(year, 0, 1).getDay() + 6) % 7            // weekday of Jan 1, Monday = 0
  const weeks = Math.ceil((dates.length + off) / 7)
  const shown = pick === 'all' ? fields : fields.filter(f => f.id === pick)
  const nowIso = today()
  const months = useMemo(() => dates.filter(d => d.slice(8) === '01').map(d => ({ d, col: Math.floor((dates.indexOf(d) + off) / 7) })), [dates, off])
  const ranges = useMemo(() => Object.fromEntries(fields.filter(f => f.type === 'number').map(f => [f.id, numberRange(f, dates, days)])), [fields, dates, days])
  const f = cur && fields.find(x => x.id === cur.fid)

  return (
    <div className="habit-heat">
      <div className="habit-pick">
        <select value={pick} onChange={e => { setPick(e.target.value); setCur(null) }} aria-label="Habit">
          <option value="all">All day fields</option>
          {fields.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <span className="habit-read">{cur && f
          ? <><b>{dayName(cur.date).slice(0, 3)} {cur.date}</b> · {f.name}: {habitText(f, days[cur.date]?.[f.id])} <button onClick={() => onOpen(cur.date)}>Open in grid ›</button></>
          : <span className="dim">hover or tap a square</span>}</span>
      </div>
      {!fields.length && <p className="dim">No day fields yet. Add some in Settings → Day fields.</p>}
      <div className="habit-scroll">
        <div className="habit-months" style={{ gridTemplateColumns: `repeat(${weeks}, var(--hs))` }}>
          {months.map(m => <span key={m.d} style={{ gridColumn: m.col + 1 }}>{new Date(year, +m.d.slice(5, 7) - 1, 1).toLocaleDateString('en-US', { month: 'short' })}</span>)}
        </div>
        {shown.map(fl => (
          <section key={fl.id} className="habit-strip">
            <h4>{fl.name} <small>{habitSummary(fl, dates, days)}</small></h4>
            <div className="habit-grid" style={{ gridTemplateColumns: `repeat(${weeks}, var(--hs))` }}
              onPointerOver={e => { const d = e.target.dataset?.date; if (d) setCur({ date: d, fid: fl.id }) }}
              onClick={e => { const d = e.target.dataset?.date; if (d) setCur({ date: d, fid: fl.id }) }}
              onDoubleClick={e => { const d = e.target.dataset?.date; if (d) onOpen(d) }}>
              {dates.map((d, i) => {
                const c = habitCell(fl, days[d]?.[fl.id], d, { today: nowIso, range: ranges[fl.id] })
                const before = startDate && d < startDate
                const sel = cur && cur.date === d && cur.fid === fl.id
                return <i key={d} data-date={d} className={'hd' + (sel ? ' sel' : '') + (c ? ' on' : '')}
                  style={{ gridColumn: Math.floor((i + off) / 7) + 1, gridRow: (i + off) % 7 + 1, ...(c ? { background: c.bg, opacity: (before ? 0.3 : 1) * c.alpha } : before ? { opacity: 0.4 } : {}) }} />
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
