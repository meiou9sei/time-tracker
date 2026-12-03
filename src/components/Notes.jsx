import { useMemo, useState } from 'react'
import { SLOTS, dayName, slotLabel } from '../utils/time.js'

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function Hl({ text, q }) {
  if (!q) return text
  return text.split(new RegExp(`(${esc(q)})`, 'ig')).map((p, i) => (p.toLowerCase() === q.toLowerCase() ? <mark key={i}>{p}</mark> : p))
}

// Every note you've put on a cell, newest first, searchable. Click one to open it in the Grid.
export function CellNotes({ days, lookup, fields, onOpen }) {
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(100)

  const all = useMemo(() => {
    const out = []
    for (const date of Object.keys(days).sort().reverse()) {
      const c = days[date]._c
      if (!c) continue
      const items = Object.entries(c).map(([k, text]) => {
        if (/^\d+$/.test(k)) {
          const i = +k, id = days[date].slots[i]
          return { date, col: i, order: i, where: slotLabel(i), id, cat: id ? lookup[id] : null, text }
        }
        const fi = fields.findIndex(f => f.id === k)
        return fi < 0 ? null : { date, col: SLOTS + fi, order: 100 + fi, where: fields[fi].name, id: '', cat: null, text }
      }).filter(Boolean).sort((a, b) => a.order - b.order)
      out.push(...items)
    }
    return out
  }, [days, lookup, fields])

  const s = q.trim().toLowerCase()
  const rows = useMemo(() => (!s ? all : all.filter(n =>
    n.text.toLowerCase().includes(s) || n.date.includes(s) || n.where.toLowerCase().includes(s) ||
    (n.cat && `${n.id} ${n.cat.name}`.toLowerCase().includes(s)))), [all, s])

  let lastDate = ''
  return (
    <div className="cell-notes">
      <input type="search" value={q} onChange={e => { setQ(e.target.value); setLimit(100) }} placeholder="search your cell notes — words, a category, a date…" aria-label="search notes" />
      <small>{rows.length.toLocaleString('en-US')} of {all.length.toLocaleString('en-US')} note{all.length === 1 ? '' : 's'}</small>
      {all.length === 0 && <div className="empty">No cell notes yet. In the Grid, select a cell and press Shift+F2 (or right-click it).</div>}
      {rows.slice(0, limit).map(n => {
        const head = n.date !== lastDate ? (lastDate = n.date, <div className="cn-date" key={'h' + n.date}>{dayName(n.date).slice(0, 3)} · {n.date}</div>) : null
        return (
          <div key={n.date + n.col}>
            {head}
            <button className="cn-row" onClick={() => onOpen(n.date, n.col)}>
              <span className="cn-where">{n.where}</span>
              {n.cat && <span className="cn-cat"><i style={{ background: n.cat.color }} />{n.id} {n.cat.name}</span>}
              <span className="cn-text"><Hl text={n.text} q={q.trim()} /></span>
            </button>
          </div>
        )
      })}
      {rows.length > limit && <button onClick={() => setLimit(l => l + 100)}>Show more</button>}
    </div>
  )
}

// Your daily Notes (the built-in Notes field), one per day, newest first, grouped by month and searchable.
// Click one to open that day in the Grid.
export function DayNotes({ days, fields, onOpen }) {
  const [q, setQ] = useState('')
  const [limit, setLimit] = useState(100)
  const fi = fields.findIndex(f => f.id === 'notes')
  const all = useMemo(() => {
    if (fi < 0) return []
    return Object.keys(days).sort().reverse()
      .map(date => ({ date, text: String(days[date].notes ?? '').trim() }))
      .filter(r => r.text)
  }, [days, fi])
  const s = q.trim().toLowerCase()
  const rows = useMemo(() => (!s ? all : all.filter(r => r.text.toLowerCase().includes(s) || r.date.includes(s) || dayName(r.date).toLowerCase().startsWith(s))), [all, s])

  let lastMonth = ''
  return (
    <div className="cell-notes day-notes">
      <input type="search" value={q} onChange={e => { setQ(e.target.value); setLimit(100) }} placeholder="search your daily notes — words or a date…" aria-label="search daily notes" />
      <small>{rows.length.toLocaleString('en-US')} of {all.length.toLocaleString('en-US')} day{all.length === 1 ? '' : 's'} with a note</small>
      {all.length === 0 && <div className="empty">No daily notes yet. Write one in the Notes column of the Grid.</div>}
      {rows.slice(0, limit).map(r => {
        const month = new Date(r.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
        const head = month !== lastMonth ? (lastMonth = month, <div className="cn-date dn-month" key={'m' + month}>{month}</div>) : null
        return (
          <div key={r.date}>
            {head}
            <button className="cn-row dn-row" onClick={() => onOpen(r.date, SLOTS + fi)}>
              <span className="cn-where">{dayName(r.date).slice(0, 3)} {r.date.slice(8)}</span>
              <span className="cn-text"><Hl text={r.text} q={q.trim()} /></span>
            </button>
          </div>
        )
      })}
      {rows.length > limit && <button onClick={() => setLimit(l => l + 100)}>Show more</button>}
    </div>
  )
}

export default function Notes({ notes, setNotes, days, lookup, fields, onOpen, initialView = 'pad' }) {
  const [view, setView] = useState(initialView)
  const count = useMemo(() => Object.values(days).reduce((a, d) => a + (d._c ? Object.keys(d._c).length : 0), 0), [days])
  const dayCount = useMemo(() => Object.values(days).filter(d => String(d.notes ?? '').trim()).length, [days])
  return (
    <div className="notes-page">
      <div className="seg">
        <button className={view === 'pad' ? 'on' : ''} onClick={() => setView('pad')}>Scratchpad</button>
        <button className={view === 'days' ? 'on' : ''} onClick={() => setView('days')}>Daily notes ({dayCount})</button>
        <button className={view === 'cells' ? 'on' : ''} onClick={() => setView('cells')}>Cell notes ({count})</button>
      </div>
      {view === 'pad' ? (
        <>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} spellCheck
            placeholder="New year’s resolutions, goals, ideas, anything…" aria-label="Notes" />
          <small>{notes.length.toLocaleString('en-US')} characters · saved automatically on this device</small>
        </>
      ) : view === 'days' ? <DayNotes days={days} fields={fields} onOpen={onOpen} />
        : <CellNotes days={days} lookup={lookup} fields={fields} onOpen={onOpen} />}
    </div>
  )
}
