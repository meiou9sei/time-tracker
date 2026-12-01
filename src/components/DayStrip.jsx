import { SLOTS, dayName, shortDate, today } from '../utils/time.js'

const WINDOW = 6          // phone: show this many half-hour slots (3 hours) either side of where you're filling
const WIDE = 700          // at least this wide: show the whole day

// The day you're filling in, as a strip of colour cells: what's already logged before and after the slots you're about
// to fill. Whole day on a wide screen (two rows: midnight–noon, noon–midnight); on a phone, a window around the fill.
export default function DayStrip({ date, slots, lookup, run, pending, pickable, nowIdx, width, onPick, nav }) {
  const wide = width >= WIDE
  let rows
  if (wide) rows = [range(0, 23), range(24, 47)]
  else {
    const anchor = run.size ? [Math.min(...run), Math.max(...run)] : [nowIdx ?? 0, nowIdx ?? 0]
    let lo = Math.max(0, anchor[0] - WINDOW), hi = Math.min(SLOTS - 1, anchor[1] + WINDOW)
    while (hi - lo < 12 && (lo > 0 || hi < SLOTS - 1)) { if (lo > 0) lo--; if (hi - lo < 12 && hi < SLOTS - 1) hi++ }   // never fewer than ~13 cells
    rows = [range(lo, hi)]
  }
  const perRow = Math.max(...rows.map(r => r.length))
  const cw = Math.max(wide ? 26 : 22, Math.min(wide ? 44 : 40, Math.floor((width - 2) / perRow)))
  const isToday = date === today()

  return (
    <div className="day-strip">
      <div className="ds-title">
        {nav && <button className="ds-nav" onClick={nav.back} disabled={!nav.canBack} aria-label="Move the fill point back one slot">‹</button>}
        <b>{dayName(date).slice(0, 3)} {shortDate(date)}</b>{isToday && <span className="dim"> · today</span>}
        {nav && <button className="ds-nav" onClick={nav.fwd} disabled={!nav.canFwd} aria-label="Move the fill point forward one slot">›</button>}
        {nav?.manual && <button className="ds-auto" onClick={nav.auto} title="Go back to the first unfilled slot">⤓ next unfilled</button>}
        <span className="ds-key"><i className="ds-run" /> filling next <i className="ds-pend" /> unfilled</span></div>
      {rows.map((r, ri) => (
        <div className="ds-row" key={ri}>
          {r.map(i => {
            const id = slots?.[i] || ''
            const cat = id && (lookup[id] || { color: '#555', fg: '#fff' })
            const cls = 'ds-c' + (run.has(i) ? ' run' : '') + (!id && pending.has(i) ? ' pend' : '') + (i === nowIdx ? ' nowc' : '')
            const canPick = pickable ? pickable.has(i) : pending.has(i)
            return (
              <div className="ds-col" key={i} style={{ width: cw }}>
                <span className="ds-t">{i % 2 === 0 ? Math.floor(i / 2) : ''}</span>
                <span className={cls} role={canPick ? 'button' : undefined} onClick={canPick ? () => onPick(i) : undefined}
                  style={cat ? { background: cat.color, color: cat.fg } : undefined} title={`${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}${id ? ' · ' + id : ''}`}>{id}</span>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function range(a, b) { const out = []; for (let i = a; i <= b; i++) out.push(i); return out }
