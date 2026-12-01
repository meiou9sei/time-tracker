// The day's custom fields, as a form (used under Backfill). Mirrors the Grid's field columns.
import { yesNoOpts } from '../utils/cells.js'

export default function DayFields({ day, fields, onChange }) {
  const val = f => day[f.id] ?? ''
  const number = fields.filter(f => f.type === 'number' && f.id !== 'happiness')
  return (
    <div className="day-fields">
      {fields.filter(f => f.id === 'happiness' && f.type === 'number').map(f => (
        <div className="happy" key={f.id}>
          <span>{f.name}</span>
          <div className="happy-row">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
              <button key={n} className={String(val(f)) === String(n) ? 'on' : ''} style={{ '--h': `${(n - 1) * 12}` }}
                onClick={() => onChange(f.id, String(val(f)) === String(n) ? '' : String(n))}>{n}</button>
            ))}
          </div>
        </div>
      ))}
      {number.length > 0 && (
        <div className="field-row">
          {number.map(f => (
            <label className="field" key={f.id}>
              <span>{f.name}</span>
              <input type="text" inputMode="decimal" value={val(f)} onChange={e => /^-?[0-9.,]*$/.test(e.target.value) && onChange(f.id, e.target.value)} />
            </label>
          ))}
        </div>
      )}
      {fields.filter(f => f.type === 'yesno').map(f => (
        <div className="field" key={f.id}>
          <span>{f.name}</span>
          <div className="yn-row">
            <button className={val(f) === 'y' ? (yesNoOpts(f).flip ? 'bad' : 'good') : ''} onClick={() => onChange(f.id, val(f) === 'y' ? '' : 'y')}>✓ Yes</button>
            <button className={val(f) === 'n' ? (yesNoOpts(f).flip ? 'good' : 'bad') : ''} onClick={() => onChange(f.id, val(f) === 'n' ? '' : 'n')}>✗ No</button>
            {yesNoOpts(f).neutral && <button className={val(f) === 'm' ? 'neu' : ''} onClick={() => onChange(f.id, val(f) === 'm' ? '' : 'm')}>– Neutral</button>}
          </div>
        </div>
      ))}
      {fields.filter(f => f.type === 'text').map(f => (
        <label className="field" key={f.id}>
          <span>{f.name}</span>
          <textarea rows={3} value={val(f)} onChange={e => onChange(f.id, e.target.value)} />
        </label>
      ))}
    </div>
  )
}
