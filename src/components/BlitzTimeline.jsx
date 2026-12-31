import { useEffect, useMemo, useRef, useState } from 'react'
import { SLOTS, slotLabel, currentSlot, today, addDays, shortDate } from '../utils/time.js'
import CategoryPicker from './CategoryPicker.jsx'
import DayFields from './DayFields.jsx'
import DayStrip from './DayStrip.jsx'
import NotePopover from './NotePopover.jsx'
import { useWidth } from '../utils/chart.js'
import { emptyDay } from '../utils/storage.js'
import { resolveTyped } from '../utils/categories.js'

const LOOKBACK_DAYS = 7
const MULTS = [1, 2, 3, 4, 6]

// Backfill: the fill point starts at your first unfilled slot (or right now, when you're caught up). Pick a category and it fills
// the next N slots, then advances. The ‹ › arrows (or tapping any cell of the day strip) move the fill point anywhere from a week
// ago to the end of today, including slots that are already filled, so you can fix things or fill ahead.
export default function BlitzTimeline({ genres, lookup, days, fields, setSlots, setField, applyCells, startDate }) {
  const [mult, setMult] = useState(1)
  const [cursor, setCursor] = useState(null)   // { date, idx } the fill point you moved to; null = follow the first unfilled slot
  const [typed, setTyped] = useState('')     // desktop quick fill: digits you've typed, committed with Enter
  const [stripRef, stripW] = useWidth()
  const [note, setNote] = useState(null)   // the cell-note editor { date, idx, anchor } for the slot at the fill point

  // every half-hour of the last week up to the end of today, oldest first. The ones that haven't finished yet (the one you're in, and
  // later today) are flagged `future`: you can fill them, but they never count as "unfilled".
  const { seq, pending, lastFilled, autoPos } = useMemo(() => {
    const t = today(), cur = currentSlot()
    const seq = []
    for (let o = LOOKBACK_DAYS; o >= 0; o--) {
      const date = addDays(t, -o)
      if (startDate && date < startDate) continue         // before you started tracking
      for (let i = 0; i < SLOTS; i++) seq.push({ date, idx: i, id: days[date]?.slots[i] || '', future: o === 0 && i >= cur })
    }
    let k = seq.length - 1                                // last filled slot that has already finished
    while (k >= 0 && (seq[k].future || !seq[k].id)) k--
    let a = k + 1                                         // the fill point: first unfilled slot after it (skipping slots you filled ahead)
    while (a < seq.length && seq[a].id) a++
    return { seq, pending: seq.slice(k + 1).filter(s => !s.future), lastFilled: k >= 0 ? seq[k] : null, autoPos: a }
  }, [days, startDate])

  // where the fill point is, as an index into seq (seq.length = nothing left to fill)
  const found = cursor ? seq.findIndex(s => s.date === cursor.date && s.idx === cursor.idx) : -1
  const manual = found >= 0
  const pos = manual ? found : autoPos
  const run = seq.slice(pos, pos + mult)

  const at = p => ({ date: seq[p].date, idx: seq[p].idx })
  const move = d => { const p = Math.max(0, Math.min(seq.length - 1, pos + d)); if (seq.length) setCursor(at(p)) }
  const jumpTo = (date, idx) => { if (seq.some(s => s.date === date && s.idx === idx)) setCursor({ date, idx }) }

  const apply = id => {
    if (!run.length) return
    const byDate = {}                                   // group by date so each day updates once
    run.forEach(s => (byDate[s.date] ||= []).push(s.idx))
    Object.entries(byDate).forEach(([d, idxs]) => setSlots(d, idxs, id))
    // a fill point you moved yourself steps on by what you just filled; otherwise it follows the first unfilled slot
    setCursor(manual && pos + mult < seq.length ? at(pos + mult) : null)
  }

  // Desktop keyboard: ← / → move the fill point; type a category number (8.1) and press Enter to fill with it.
  const api = useRef({})
  const typedId = resolveTyped(lookup, typed)
  // Fill the outlined slots with the typed category, then carry on forward (dir 1, as usual) or back to the slot before (dir -1).
  const commitTyped = dir => {
    const id = resolveTyped(lookup, typed)
    if (!id || !run.length) return
    const start = pos
    apply(id)
    setTyped('')
    if (dir < 0) setCursor(at(Math.max(0, start - 1)))
  }
  api.current = { move, typed, commit: commitTyped }
  useEffect(() => {
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target, tag = t?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return   // don't steal keys from text boxes
      const k = e.key, a = api.current
      if (k === 'ArrowLeft') { e.preventDefault(); a.move(-1) }
      else if (k === 'ArrowRight') { e.preventDefault(); a.move(1) }
      else if (/^[0-9.]$/.test(k)) { e.preventDefault(); setTyped(s => (s + k).slice(0, 8)) }
      else if (k === 'Backspace' && a.typed) { e.preventDefault(); setTyped(s => s.slice(0, -1)) }
      else if (k === 'Escape' && a.typed) setTyped('')
      else if (k === 'Enter' && a.typed) { e.preventDefault(); a.commit(1) }
      else if (k === 'Tab') { e.preventDefault(); if (a.typed) a.commit(e.shiftKey ? -1 : 1); else a.move(e.shiftKey ? -1 : 1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // the day being filled: that of the first slot of the next fill (or today when you're all caught up)
  const stripDate = run[0]?.date || today()
  const runSet = new Set(run.filter(s => s.date === stripDate).map(s => s.idx))
  const pendSet = new Set(pending.filter(s => s.date === stripDate).map(s => s.idx))
  const pickSet = new Set(seq.filter(s => s.date === stripDate).map(s => s.idx))      // any slot of that day (even later today) can be tapped
  const nowIdx = stripDate === today() ? Math.min(SLOTS - 1, currentSlot()) : null

  const noteSlot = run[0]                                // notes go on the first slot of the next fill
  const noteText = noteSlot ? days[noteSlot.date]?._c?.[noteSlot.idx] || '' : ''
  const saveNote = text => { if (note) applyCells([{ date: note.date, col: '#' + note.idx, value: text.trim() }]); setNote(null) }
  const prevId = (pos > 0 ? seq[pos - 1].id : '') || lastFilled?.id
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

      <div ref={stripRef}>
        <DayStrip date={stripDate} slots={days[stripDate]?.slots} lookup={lookup} run={runSet} pending={pendSet} pickable={pickSet} nowIdx={nowIdx} width={stripW}
          onPick={i => jumpTo(stripDate, i)}
          nav={{ back: () => move(-1), fwd: () => move(1), canBack: seq.length > 0 && pos > 0, canFwd: seq.length > 0 && pos < seq.length - 1, manual, auto: () => setCursor(null) }} />
      </div>

      <div className={'qf' + (typed ? ' typing' : '')}>
        <span className="qf-keys">← → or Tab / Shift+Tab move · type a number, then Enter or Tab to fill (the dot is optional: 81 = 8.1)</span>
        {typed && (
          <span className="qf-typed">
            <b>{typed}</b>
            {typedId
              ? <><i style={{ background: lookup[typedId].color }} />{typedId !== typed && <b>{typedId}</b>} {lookup[typedId].name} <kbd>Enter</kbd> / <kbd>Tab</kbd> fills</>
              : <span className="qf-bad">no category “{typed}”</span>}
          </span>
        )}
      </div>

      {pending.length === 0 && <div className="done">✓ all caught up — nothing unfilled since your last entry. The fill point is on right now (you can fill ahead too); use ‹ › to move it, or fix earlier slots.</div>}

      <div className="blitz-actions">
        {noteSlot && (
          <button className={'note-btn' + (noteText ? ' has' : '')} title="Add a note to this slot (like a cell note in the Grid)"
            onClick={e => { const b = e.currentTarget.getBoundingClientRect(); setNote({ date: noteSlot.date, idx: noteSlot.idx, anchor: { left: b.left, top: b.top, bottom: b.bottom } }) }}>
            💬 {noteText ? 'Edit note' : 'Note'} <small>for {slotLabel(noteSlot.idx)}</small>{noteText && <span className="note-prev">{noteText}</span>}
          </button>
        )}
        {prevId && run.length > 0 && (
          <button className="same" style={{ background: lookup[prevId]?.color, color: lookup[prevId]?.fg }} onClick={() => apply(prevId)}>
            ↻ same as before ({prevId})
          </button>
        )}
      </div>

      {run.length > 0 && <CategoryPicker genres={genres} lookup={lookup} onPick={apply} />}

      {pending.length > 0 && (
        <details className="pending-wrap">
          <summary>All {pending.length} unfilled slots <small>(tap one to start there)</small></summary>
          <div className="pending">
            {pending.map((s, i) => {
              const header = s.date !== lastDate ? (lastDate = s.date, <div className="date-sep" key={s.date}>{shortDate(s.date)}</div>) : null
              const inRun = run.some(r => r.date === s.date && r.idx === s.idx)
              return (
                <span key={s.date + s.idx}>
                  {header}
                  <button className={'pend' + (inRun ? ' run' : '')} onClick={() => jumpTo(s.date, s.idx)}>{slotLabel(s.idx)}</button>
                </span>
              )
            })}
          </div>
        </details>
      )}

 {note && <NotePopover title={`${shortDate(note.date)} · ${slotLabel(note.idx)}`} subtitle={lookup[days[note.date]?.slots[note.idx]]?.name || ''}
        initial={days[note.date]?._c?.[note.idx] || ''} anchor={note.anchor} onSave={saveNote} onClose={() => setNote(null)} />}

      <div className="fab-nav" role="group" aria-label="Move the fill point">
        <button onClick={() => move(-1)} disabled={!(seq.length > 0 && pos > 0)} aria-label="Move the fill point back one slot">‹</button>
        <span className="fab-time">{run.length ? slotLabel(run[0].idx) : '–'}{run.length > 1 ? `+${run.length - 1}` : ''}</span>
        <button onClick={() => move(1)} disabled={!(seq.length > 0 && pos < seq.length - 1)} aria-label="Move the fill point forward one slot">›</button>
      </div>

      <details className="day-details">
        <summary>today’s stats &amp; notes</summary>
        <DayFields day={days[today()] || emptyDay()} fields={fields} onChange={(k, v) => setField(today(), k, v)} />
      </details>
    </div>
  )
}
