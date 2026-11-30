import { useMemo, useState } from 'react'
import { SLOTS, slotLabel, currentSlot, today, addDays, shortDate } from '../utils/time.js'
import CategoryPicker from './CategoryPicker.jsx'
import DayFields from './DayFields.jsx'
import { emptyDay } from '../utils/storage.js'

const LOOKBACK_DAYS = 7
const MULTS = [1, 2, 3, 4, 6]

// Backfill: lists every unfilled slot since your last entry. Pick a category and it
// fills the next N slots, then advances. Built for fast catch-up on a phone.
export default function BlitzTimeline({ genres, lookup, days, fields, setSlots, setField, startDate }) {
  const [mult, setMult] = useState(1)
  const [sel, setSel] = useState(0)   // index within pending, for tap-to-jump

  const { pending, lastFilled } = useMemo(() => {
    const t = today(), cur = currentSlot()
    const seq = []
    for (let o = LOOKBACK_DAYS; o >= 0; o--) {
      const date = addDays(t, -o)
      if (startDate && date < startDate) continue         // before you started tracking
      for (let i = 0; i < SLOTS; i++) {
        if (o === 0 && i >= cur) break          // current slot is still in progress
        seq.push({ date, idx: i, id: days[date]?.slots[i] || '' })
      }
    }
    let k = seq.length - 1
    while (k >= 0 && !seq[k].id) k--
    return { pending: seq.slice(k + 1), lastFilled: k >= 0 ? seq[k] : null }
  }, [days, startDate])

  const safeSel = Math.min(sel, Math.max(0, pending.length - 1))

  const apply = id => {
    const targets = pending.slice(safeSel, safeSel + mult)
    // group by date so each day updates once
    const byDate = {}
    targets.forEach(s => (byDate[s.date] ||= []).push(s.idx))
    Object.entries(byDate).forEach(([d, idxs]) => setSlots(d, idxs, id))
    setSel(0)
  }

  const prevId = lastFilled?.id
  let lastDate = ''
  return (
    <div className="blitz">
      <div className="blitz-head">
        <b>{pending.length}</b> unfilled slot{pending.length === 1 ? '' : 's'} ({(pending.length / 2).toFixed(1)}h)
        <div className="mult">
          fill
          {MULTS.map(m => <button key={m} className={m === mult ? 'on' : ''} onClick={() => setMult(m)}>×{m}</button>)}
          <small>{mult * 30}min</small>
        </div>
      </div>

      <div className="pending">
        {pending.length === 0 && <div className="done">✓ all caught up — nothing unfilled since your last entry.</div>}
        {pending.map((s, i) => {
          const header = s.date !== lastDate ? (lastDate = s.date, <div className="date-sep" key={s.date}>{shortDate(s.date)}</div>) : null
          const inRun = i >= safeSel && i < safeSel + mult
          return (
            <span key={s.date + s.idx}>
              {header}
              <button className={'pend' + (inRun ? ' run' : '')} onClick={() => setSel(i)}>{slotLabel(s.idx)}</button>
            </span>
          )
        })}
      </div>

      <div className="blitz-actions">
        {prevId && pending.length > 0 && (
          <button className="same" style={{ background: lookup[prevId]?.color, color: lookup[prevId]?.fg }} onClick={() => apply(prevId)}>
            ↻ same as before ({prevId})
          </button>
        )}
      </div>

      {pending.length > 0 && <CategoryPicker genres={genres} lookup={lookup} onPick={apply} />}

      <details className="day-details">
        <summary>today’s stats &amp; notes</summary>
        <DayFields day={days[today()] || emptyDay()} fields={fields} onChange={(k, v) => setField(today(), k, v)} />
      </details>
    </div>
  )
}
