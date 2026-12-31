import { useEffect, useMemo, useState } from 'react'
import { START_COLUMNS, daysBetween, fmtDate, newGoalId, TINTS, tintColor, targetProgress, isTarget } from '../utils/goals.js'
import { SAMPLE_AS_OF, sampleData } from '../utils/goalsSample.js'
import { dateRange, dayName, today } from '../utils/time.js'
import { newFieldId, nextYesNo, yesNoOpts } from '../utils/cells.js'
import { gradientStyle, textFillStyle } from '../utils/gradient.js'

function Order({ onMove, canBack, canFwd, back = '↑', fwd = '↓', backLabel = 'Move up', fwdLabel = 'Move down' }) {
  return (
    <span className="g-order">
      <button type="button" disabled={!canBack} aria-label={backLabel} title={backLabel} onClick={() => onMove(-1)}>{back}</button>
      <button type="button" disabled={!canFwd} aria-label={fwdLabel} title={fwdLabel} onClick={() => onMove(1)}>{fwd}</button>
    </span>
  )
}
// swap two items of a list (found by id) with their neighbor `dir` places away among `visible` (the ones you can see); the rest stay put
function moveAmong(all, visible, id, dir) {
  const i = visible.findIndex(x => x.id === id), j = i + dir
  if (i < 0 || j < 0 || j >= visible.length) return all
  const a = all.findIndex(x => x.id === id), b = all.findIndex(x => x.id === visible[j].id)
  const out = all.slice(); [out[a], out[b]] = [out[b], out[a]]
  return out
}

function Tints({ value, onPick }) {
  return (
    <span className="g-tints" role="group" aria-label="Tint">
      <button type="button" className={'g-tint none' + (!value ? ' on' : '')} aria-label="No tint" title="No tint" onClick={() => onPick('')}>∅</button>
      {TINTS.map(t => <button type="button" key={t.id} className={'g-tint' + (value === t.id ? ' on' : '')} style={{ background: t.c }} aria-label={`Tint ${t.name}`} title={t.name} onClick={() => onPick(t.id)} />)}
    </span>
  )
}

// ---- checklists --------------------------------------------------------------------------------------
function Checklist({ g, ro, asOf, onChange, onEdit }) {
  const done = g.items.filter(i => i.done).length
  const away = g.due ? daysBetween(asOf, g.due) : null
  const toggle = i => onChange({ items: g.items.map((it, k) => (k === i ? { ...it, done: !it.done } : it)) })
  return (
    <div className={'goal' + (g.items.length && done === g.items.length ? ' all' : '') + (g.tint ? ' tinted' : '')} data-goal={g.id} data-tint={g.tint || undefined} style={g.tint ? { '--tint': tintColor(g.tint) } : undefined}>
      <div className="g-top">
        <b className="g-name">{g.name}</b>
        <span className="g-count">{done}/{g.items.length}</span>
        {!ro && <button className="g-edit" onClick={onEdit} aria-label={`Edit ${g.name}`} title="Edit">✎</button>}
      </div>
      {g.due && <div className={'g-due' + (away < 0 && done < g.items.length ? ' late' : '')}>{away > 0 ? `${away} days away · ${fmtDate(g.due)}` : away === 0 ? 'today' : `${fmtDate(g.due)} has passed`}</div>}
      <ul className="g-items">
        {g.items.map((it, i) => (
          <li key={i} className={it.done ? 'done' : ''}><label><input type="checkbox" checked={!!it.done} disabled={ro} onChange={() => toggle(i)} /> {it.text}</label></li>
        ))}
      </ul>
    </div>
  )
}

function Edit({ g, upd, del, close, archive, move, canUp, canDown }) {
  const [txt, setTxt] = useState(() => g.items.map(i => i.text).join('\n'))
  const setItems = t => {
    setTxt(t)
    const old = new Map(g.items.map(i => [i.text, i.done]))
    upd({ items: t.split('\n').map(s => s.trim()).filter(Boolean).map(text => ({ text, done: !!old.get(text) })) })
  }
  return (
    <div className="g-editor">
      <label className="gf"><span>Name</span><input value={g.name} onChange={e => upd({ name: e.target.value })} /></label>
      <label className="gf"><span>One item per line</span><textarea rows={Math.max(3, g.items.length + 1)} value={txt} onChange={e => setItems(e.target.value)} /></label>
      <label className="gf"><span>Date (optional)</span><input type="date" value={g.due || ''} onChange={e => upd({ due: e.target.value })} /></label>
      <div className="gf"><span>Tint</span><Tints value={g.tint} onPick={t => upd({ tint: t })} /></div>
      <div className="g-editor-btns">
        <button onClick={close}>Done</button>
        <Order onMove={move} canBack={canUp} canFwd={canDown} />
        <button onClick={archive} title="Hide it from the list and keep it under Archived">Archive</button>
        <button className="danger" onClick={() => { if (confirm(`Delete “${g.name}”?`)) del() }}>Delete</button>
      </div>
    </div>
  )
}

// ---- targets: measure a column between a start and end date -------------------------------------------------
function TargetCard({ t, p, ro, onEdit }) {
  const done = p.target > 0 && p.actual >= p.target
  const fmt = n => String(Math.round(n * 10) / 10)
  return (
    <div className={'g-target' + (done ? ' hit' : p.diff < 0 ? ' behind' : ' ahead') + (t.tint ? ' tinted' : '')} data-target={t.id} style={t.tint ? { '--tint': tintColor(t.tint) } : undefined}>
      <div className="g-top"><b className="g-name">{t.name}</b><span className="g-count">{fmt(p.actual)}/{t.target}</span>{!ro && <button className="g-edit" onClick={onEdit} aria-label={`Edit target ${t.name}`} title="Edit">✎</button>}</div>
      <div className="g-bar"><i style={{ width: p.pct + '%' }} /><u style={{ left: p.markPct + '%' }} title="where an even pace would have you today" /></div>
      <div className="g-due">{p.bad ? 'Set a start and end date' : `${p.from ? `from ${p.from} · ` : ''}${fmtDate(t.start)} → ${fmtDate(t.end)} · ${p.daysLeft} days left · ${done ? 'target reached 🎉' : `${fmt(Math.abs(p.diff))} ${t.unit || ''} ${p.diff < 0 ? 'behind' : 'ahead of'} pace`}`}</div>
    </div>
  )
}

function TargetEdit({ t, fields, upd, del, close, move, canUp, canDown, archive }) {
  const pick = fields.filter(f => f.type !== 'text' && f.id !== 'notes')
  return (
    <div className="g-editor">
      <label className="gf"><span>Name</span><input value={t.name} onChange={e => upd({ name: e.target.value })} /></label>
      <label className="gf"><span>Measure which column?</span>
        <select value={t.field} aria-label="Target column" onChange={e => { const f = pick.find(x => x.id === e.target.value); upd({ field: e.target.value, ...(f && (!t.name || t.name === 'New target') ? { name: f.name } : {}) }) }}>
          {!pick.some(f => f.id === t.field) && <option value={t.field}>(missing column)</option>}
          {pick.map(f => <option key={f.id} value={f.id}>{f.name} — {f.type === 'yesno' ? 'count yes days' : 'add up'}{f.where === 'goals' ? '' : ' (time grid)'}</option>)}
        </select>
      </label>
      <label className="gf"><span>Start date</span><input type="date" aria-label="Target start" value={t.start} onChange={e => upd({ start: e.target.value })} /></label>
      <label className="gf"><span>End date</span><input type="date" aria-label="Target end" value={t.end} onChange={e => upd({ end: e.target.value })} /></label>
      <label className="gf"><span>Starting number (already done before the start date, optional)</span><input inputMode="decimal" aria-label="Target starting number" value={t.from || ''} onChange={e => upd({ from: parseFloat(e.target.value) || 0 })} placeholder="0" /></label>
      {!!t.from && <label className="check"><input type="checkbox" aria-label="Bar starts at my starting number" checked={!!t.barFrom} onChange={e => upd({ barFrom: e.target.checked })} /> Start the progress bar at my starting number (instead of 0)</label>}
      <label className="gf"><span>Target (the number you want to reach by the end date)</span><input inputMode="decimal" aria-label="Target number" value={t.target || ''} onChange={e => upd({ target: parseFloat(e.target.value) || 0 })} /></label>
      <div className="gf"><span>Tint</span><Tints value={t.tint} onPick={c => upd({ tint: c })} /></div>
      <div className="g-editor-btns">
        <button onClick={close}>Done</button>
        <Order onMove={move} canBack={canUp} canFwd={canDown} />
        <button onClick={archive} title="Retire this target and keep it under Archived">Archive</button>
        <button className="danger" onClick={() => { if (confirm(`Delete the target “${t.name}”?`)) del() }}>Delete</button>
      </div>
    </div>
  )
}

// ---- the table: dates down the side, one narrow column per goal field, names written at an angle ----------
function CellInput({ value, onCommit, style, label }) {
  const [v, setV] = useState(value ?? '')
  useEffect(() => setV(value ?? ''), [value])
  const commit = () => { if (v !== (value ?? '')) onCommit(v) }
  return <input className="gc-in" style={style} inputMode="decimal" value={v} aria-label={label} onChange={e => setV(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') e.target.blur() }} />
}

// ---- an expanded text cell: wide, wraps, and you can edit it right there --------------------------------------
function NoteBox({ value, onCommit, label, style, ro }) {
  const [v, setV] = useState(value)
  useEffect(() => setV(value), [value])
  if (ro) return <div className="gc-note" style={style}>{value}</div>
  return <textarea className="gc-note" style={style} aria-label={label} rows={Math.min(8, Math.max(1, v.split('\n').length + Math.floor(v.length / 34)))} value={v}
    onChange={e => setV(e.target.value)} onBlur={() => { if (v !== value) onCommit(v.trim()) }} />
}

function GoalTable({ cols, days, setField, ro, asOf, ym, setYm, sel, setSel }) {
  const [open, setOpen] = useState([])                      // text columns shown wide
  const isOpen = f => f.type === 'text' && open.includes(f.id)
  const clickHeader = f => {
    if (f.type === 'text') { const on = !open.includes(f.id); setOpen(on ? [...open, f.id] : open.filter(x => x !== f.id)); setSel(on ? f.id : sel === f.id ? null : sel) }
    else setSel(sel === f.id ? null : f.id)
  }
  const dates = useMemo(() => dateRange(`${ym[0]}-${String(ym[1] + 1).padStart(2, '0')}-01`, new Date(ym[0], ym[1] + 1, 0).toLocaleDateString('sv-SE')), [ym])
  const monthName = new Date(ym[0], ym[1], 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const step = n => setYm(([y, m]) => { const d = new Date(y, m + n, 1); return [d.getFullYear(), d.getMonth()] })
  const cell = (f, d) => {
    const v = days[d]?.[f.id] ?? ''
    const label = `${f.name} on ${d}`
    if (f.type === 'yesno') {
      const cls = 'gc yn ' + (v === 'y' ? 'yes' : v === 'n' ? 'no' : v === 'm' ? 'neu' : '') + (yesNoOpts(f).flip ? ' flip' : '')
      return <button className={cls} aria-label={label} disabled={ro} onClick={() => setField(d, f.id, nextYesNo(v, f))}>{v === 'y' ? '✓' : v === 'n' ? '✗' : v === 'm' ? '–' : ''}</button>
    }
    if (f.type === 'text') {
      const st = textFillStyle(f, v, d, asOf)
      if (isOpen(f)) return <NoteBox value={String(v)} label={label} style={st} ro={ro} onCommit={t => setField(d, f.id, t)} />
      return <button className={'gc tx' + (v ? ' has' : '')} style={st} aria-label={label} title={v || ''} disabled={ro} onClick={() => { const t = prompt(f.name + ' — ' + d, v); if (t !== null) setField(d, f.id, t) }}>{v ? '●' : ''}</button>
    }
    return ro ? <span className="gc num" style={gradientStyle(f, v)}>{v}</span> : <CellInput value={v} label={label} style={gradientStyle(f, v)} onCommit={nv => setField(d, f.id, nv.trim())} />
  }
  return (
    <div className="gt">
      <div className="gt-nav">
        <button onClick={() => step(-1)} aria-label="Previous month">‹</button>
        <b>{monthName}</b>
        <button onClick={() => step(1)} aria-label="Next month">›</button>
      </div>
      <div className="gt-scroll">
        <table>
          <thead>
            <tr>
              <th className="gt-date" />
              {cols.map((f, ci) => (
                <th key={f.id} className={'rot' + (sel === f.id ? ' on' : '') + (isOpen(f) ? ' wide' : '') + (f.tint ? ' tinted' : '')} data-tint={f.tint || undefined} style={{ zIndex: 20 - Math.min(ci, 15), ...(f.tint ? { '--tint': tintColor(f.tint) } : {}) }}>
                  <button onClick={() => clickHeader(f)} title={f.type === 'text' ? `${f.name} — click to ${isOpen(f) ? 'shrink' : 'expand'}` : f.name} aria-expanded={f.type === 'text' ? isOpen(f) : undefined}><span>{f.name}</span></button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dates.map(d => (
              <tr key={d} className={(d === asOf ? 'now ' : '') + (d > asOf ? 'later ' : '') + (['Sat', 'Sun'].includes(dayName(d).slice(0, 3)) ? 'wknd' : '')}>
                <td className="gt-date"><span>{dayName(d).slice(0, 3)}</span> {+d.slice(8)}</td>
                {cols.map(f => <td key={f.id} className={(f.tint ? 'tinted' : '') + (isOpen(f) ? ' wide' : '') || undefined} style={f.tint ? { '--tint': tintColor(f.tint) } : undefined}>{cell(f, d)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function Goals({ goals, setGoals, days, fields, setFields, setField }) {
  const [sample, setSample] = useState(false)
  const [editing, setEditing] = useState(null)
  const [sel, setSel] = useState(null)                       // the column whose name you tapped
  const asOf = sample ? SAMPLE_AS_OF : today()
  const [ym, setYm] = useState(() => [+asOf.slice(0, 4), +asOf.slice(5, 7) - 1])
  const data = useMemo(() => (sample ? sampleData() : { goals, days, fields }), [sample, goals, days, fields])
  const lists = data.goals.filter(g => !isTarget(g))
  const archived = lists.filter(g => g.archived)
  const shown = lists.filter(g => !g.archived)
  const allTargets = sample ? data.targets : goals.filter(isTarget)
  const targets = allTargets.filter(t => !t.archived)
  const archivedTargets = allTargets.filter(t => t.archived)
  const [editingT, setEditingT] = useState(null)
  const cols = data.fields.filter(f => f.where === 'goals' && !f.archived)
  const archivedCols = data.fields.filter(f => f.where === 'goals' && f.archived)
  const movable = fields.filter(f => f.where !== 'goals' && f.id !== 'notes')
  const ro = sample
  const toggleSample = () => { const next = !sample; setSample(next); setEditing(null); setSel(null); const d = next ? SAMPLE_AS_OF : today(); setYm([+d.slice(0, 4), +d.slice(5, 7) - 1]) }
  const upd = id => patch => setGoals(goals.map(g => (g.id === id ? { ...g, ...patch } : g)))
  const selField = sel && fields.find(f => f.id === sel && !f.archived)

  const addCol = type => {
    const name = prompt(type === 'yesno' ? 'Name of the Yes/No column (e.g. Gym)' : type === 'number' ? 'Name of the number column (e.g. Pages read)' : 'Name of the text column')
    if (name && name.trim()) setFields([...fields, { id: newFieldId(), name: name.trim(), type, where: 'goals' }])
  }
  const addStart = () => {
    const have = new Set(fields.map(f => f.name.toLowerCase()))
    setFields([...fields, ...START_COLUMNS.filter(c => !have.has(c.name.toLowerCase())).map(c => ({ id: newFieldId(), name: c.name, type: c.type, where: 'goals' }))])
  }
  const patchField = (id, p) => setFields(fields.map(f => (f.id === id ? { ...f, ...p } : f)))

  return (
    <div className="goals">
      <div className="goals-head">
        <h2>Goals</h2>
        <button className="preview" onClick={toggleSample}>{sample ? '← Back to my goals' : '👁 Preview with sample data (Jan 24)'}</button>
      </div>
      {sample && <div className="goals-sample" role="status"><b>Sample preview.</b> Pretend progress up to Sunday, January 24. Nothing here is saved, and your real goals and logs are untouched.</div>}

      <section className="g-sec">
        <h3>Checklists</h3>
        {lists.filter(g => !g.archived).length === 0 && <p className="dim">No checklists yet. Use “＋ Add a checklist” for a list of things you want to get done (trips to take, things to learn…).</p>}
        <div className="g-grid">
          {lists.filter(g => !g.archived).map(g => (
            <div key={g.id} className="g-wrap">
              <Checklist g={g} ro={ro} asOf={asOf} onChange={upd(g.id)} onEdit={() => setEditing(editing === g.id ? null : g.id)} />
              {!ro && editing === g.id && <Edit g={g} move={d => setGoals(moveAmong(goals, shown, g.id, d))} canUp={shown.findIndex(x => x.id === g.id) > 0} canDown={shown.findIndex(x => x.id === g.id) < shown.length - 1} upd={upd(g.id)} del={() => { setGoals(goals.filter(x => x.id !== g.id)); setEditing(null) }} close={() => setEditing(null)} archive={() => { upd(g.id)({ archived: today() }); setEditing(null) }} />}
            </div>
          ))}
        </div>
        {archived.length > 0 && (
          <details className="g-archived">
            <summary>Archived ({archived.length})</summary>
            <ul>
              {archived.map(g => (
                <li key={g.id} data-archived={g.id}>
                  <span><b>{g.name}</b> <small>{g.items.filter(i => i.done).length}/{g.items.length} done · archived {new Date(g.archived + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</small></span>
                  {!ro && <><button onClick={() => upd(g.id)({ archived: '' })}>Restore</button><button className="danger" onClick={() => { if (confirm(`Delete “${g.name}” for good?`)) setGoals(goals.filter(x => x.id !== g.id)) }}>Delete</button></>}
                </li>
              ))}
            </ul>
          </details>
        )}
        {!ro && (
          <div className="goals-add">
            <button onClick={() => { const g = { id: newGoalId(), name: 'New checklist', due: '', items: [{ text: 'First step', done: false }] }; setGoals([...goals, g]); setEditing(g.id) }}>＋ Add a checklist</button>
          </div>
        )}
      </section>

      <section className="g-sec">
        <h3>Day by day</h3>
        {cols.length === 0
          ? <p className="dim">No columns yet. Each column is a Yes/No, number or text field that lives here instead of on the time grid.</p>
          : null}
        <div className="g-split">
          <div className="g-left">
            {cols.length > 0 && <GoalTable cols={cols} days={data.days} setField={setField} ro={ro} asOf={asOf} ym={ym} setYm={setYm} sel={sel} setSel={setSel} />}
          </div>
          <aside className="g-side">
            <h3>Targets</h3>
            {targets.length === 0 && <p className="dim">A target measures a column between a start and end date (say, 1,000 pages from Jan 4 to Mar 31) and shows whether you are ahead of or behind an even pace.</p>}
            <div className="g-targets">
              {targets.map(t0 => { const ft = fields.find(f => f.id === t0.field)?.type; const t = sample ? t0 : { ...t0, mode: ft === 'yesno' ? 'count' : 'sum', unit: ft === 'yesno' ? 'days' : '' }; return (
                <div key={t.id} className="g-wrap">
                  <TargetCard t={t} p={targetProgress(t, data.days, asOf)} ro={ro} onEdit={() => setEditingT(editingT === t0.id ? null : t0.id)} />
                  {!ro && editingT === t0.id && <TargetEdit t={t0} archive={() => { setGoals(goals.map(g => (g.id === t0.id ? { ...g, archived: today() } : g))); setEditingT(null) }} move={d => setGoals(moveAmong(goals, targets, t0.id, d))} canUp={targets.findIndex(x => x.id === t0.id) > 0} canDown={targets.findIndex(x => x.id === t0.id) < targets.length - 1} fields={fields} upd={patch => setGoals(goals.map(g => (g.id === t0.id ? { ...g, ...patch } : g)))} del={() => { setGoals(goals.filter(g => g.id !== t0.id)); setEditingT(null) }} close={() => setEditingT(null)} />}
                </div>
              ) })}
            </div>
            {archivedTargets.length > 0 && (
              <details className="g-archived">
                <summary>Archived targets ({archivedTargets.length})</summary>
                <ul>
                  {archivedTargets.map(t => {
                    const ft = fields.find(f => f.id === t.field)?.type
                    const p = targetProgress({ ...t, mode: ft === 'yesno' ? 'count' : 'sum' }, data.days, t.archived < t.end ? t.archived : t.end)
                    return (
                      <li key={t.id} data-archived-target={t.id}>
                        <span><b>{t.name}</b> <small>{Math.round(p.actual * 10) / 10}/{t.target} · archived {new Date(t.archived + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</small></span>
                        <button onClick={() => setGoals(goals.map(g => (g.id === t.id ? { ...g, archived: '' } : g)))}>Restore</button>
                        <button className="danger" onClick={() => { if (confirm(`Delete the target “${t.name}” for good?`)) setGoals(goals.filter(g => g.id !== t.id)) }}>Delete</button>
                      </li>
                    )
                  })}
                </ul>
              </details>
            )}
            {!ro && (
              <div className="goals-add">
                <button onClick={() => {
                  const f = fields.find(x => x.where === 'goals' && x.type !== 'text') || fields.find(x => x.type !== 'text' && x.id !== 'notes')
                  if (!f) { alert('Make a Yes/No or number column first, then set a target for it.'); return }
                  const t = { id: newGoalId(), kind: 'target', name: f.name, field: f.id, start: today(), end: '', target: 0 }
                  setGoals([...goals, t]); setEditingT(t.id)
                }}>＋ Add a target</button>
              </div>
            )}
          </aside>
        </div>
        {archivedCols.length > 0 && (
          <details className="g-archived">
            <summary>Archived columns ({archivedCols.length})</summary>
            <ul>
              {archivedCols.map(f => (
                <li key={f.id} data-archived-col={f.id}>
                  <span><b>{f.name}</b> <small>archived {new Date(f.archived + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · its entries are kept</small></span>
                  {!ro && <button onClick={() => patchField(f.id, { archived: undefined })}>Restore</button>}
                </li>
              ))}
            </ul>
          </details>
        )}
        {!ro && selField && (
          <div className="gt-actions" role="group" aria-label={`Column ${selField.name}`}>
            <b>{selField.name}</b>
            <button onClick={() => { const n = prompt('Rename the column', selField.name); if (n && n.trim()) patchField(selField.id, { name: n.trim() }) }}>Rename</button>
            <Order onMove={d => setFields(moveAmong(fields, cols, selField.id, d))} canBack={cols.findIndex(f => f.id === selField.id) > 0} canFwd={cols.findIndex(f => f.id === selField.id) < cols.length - 1} back="◀" fwd="▶" backLabel="Move column left" fwdLabel="Move column right" />
            <button onClick={() => { patchField(selField.id, { archived: today() }); setSel(null) }} title="Hide this column and keep it under Archived columns (nothing is deleted)">Archive</button>
            <button onClick={() => { patchField(selField.id, { where: undefined }); setSel(null) }}>Move back to the time grid</button>
            <Tints value={selField.tint} onPick={t => patchField(selField.id, { tint: t || undefined })} />
          </div>
        )}
        {!ro && (
          <div className="goals-add">
            <button onClick={() => addCol('yesno')}>＋ Yes/No column</button>
            <button onClick={() => addCol('number')}>＋ Number column</button>
            <button onClick={() => addCol('text')}>＋ Text column</button>
            {movable.length > 0 && (
              <select value="" aria-label="Move a field here" onChange={e => { if (e.target.value) patchField(e.target.value, { where: 'goals' }) }}>
                <option value="">move a time-grid field here…</option>
                {movable.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            )}
            <button className="quiet" onClick={addStart}>Add some starter columns</button>
          </div>
        )}
      </section>
    </div>
  )
}
