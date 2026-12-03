import { useMemo } from 'react'
import { addDays, dateRange, dayName, today } from '../utils/time.js'
import { aggregate, bucketsFor, prevRange } from '../utils/stats.js'
import { monthKey, weekKey, yearKey } from '../utils/reflect.js'

const fmtH = slots => `${Math.round(slots * 5) / 10}h`
const num = v => (Number.isInteger(v) ? v.toLocaleString('en-US') : (Math.round(v * 10) / 10).toLocaleString('en-US'))
const pct = p => `${Math.round(p * 100)}%`

function Delta({ cur, prev, fmt = fmtH, hasPrev = true }) {
  if (!hasPrev) return <span className="dim">no data before</span>
  const d = cur - prev
  if (Math.abs(d) < 1e-9) return <span className="dim">• same</span>
  return <span className="dim">{d > 0 ? '▲' : '▼'} {fmt(Math.abs(d))}</span>
}

// Per-field summary over a set of dates.
function fieldStats(fields, days, dates) {
  const out = {}
  for (const f of fields) {
    if (f.type === 'text') continue
    const vals = []
    for (const d of dates) {
      const v = days[d]?.[f.id]
      if (v === undefined || v === '') continue
      if (f.type === 'number') { const n = parseFloat(v); if (!isNaN(n)) vals.push({ d, n }) }
      else vals.push({ d, v })
    }
    out[f.id] = f.type === 'number'
      ? { n: vals.length, avg: vals.length ? vals.reduce((a, x) => a + x.n, 0) / vals.length : null, vals }
      : { n: vals.length, yes: vals.filter(x => x.v === 'y').length, answered: vals.filter(x => x.v !== 'm').length, neutral: vals.filter(x => x.v === 'm').length }
  }
  return out
}

// One-screen summary of a week / month / year, compared with the period before it.
export default function Recap({ mode, anchor, range, genres, lookup, days, fields, startDate, floor, reflections, setReflection }) {
  const data = useMemo(() => {
    const ds = dateRange(range.start, range.end)
    const cur = aggregate({ genres, lookup, days, buckets: bucketsFor(mode, range), level: 'genre', floor })
    const curCat = aggregate({ genres, lookup, days, buckets: bucketsFor(mode, range), level: 'category', floor })
    let prev = null, pds = []
    const pr = prevRange(mode, range, anchor, days, startDate)
    if (pr) {
      pds = dateRange(pr.start, pr.end)
      prev = aggregate({ genres, lookup, days, buckets: bucketsFor(mode, pr), level: 'genre', floor })
    }
    const t = today()
    const elapsed = ds.filter(d => d <= t && (!floor || d >= floor))
    const logged = ds.filter(d => days[d]?.slots.some(Boolean))
    let streak = 0, best = 0
    for (const d of ds) { if (days[d]?.slots.some(Boolean)) { streak++; best = Math.max(best, streak) } else streak = 0 }
    return { ds, cur, curCat, prev, elapsed: elapsed.length, logged: logged.length, best,
      fs: fieldStats(fields, days, ds), pfs: prev ? fieldStats(fields, days, pds) : null }
  }, [mode, anchor, range, genres, lookup, days, fields, startDate, floor])

  const { cur, curCat, prev } = data
  const prevMap = new Map((prev?.series || []).map(s => [s.key, s]))
  const keys = [...cur.series.map(s => s.key), ...(prev?.series || []).map(s => s.key).filter(k => !cur.series.some(s => s.key === k))]
  const meta = k => cur.series.find(s => s.key === k) || prev.series.find(s => s.key === k)
  const max = Math.max(1, ...keys.map(k => Math.max(cur.series.find(s => s.key === k)?.total || 0, prevMap.get(k)?.total || 0)))

  const happy = fields.find(f => f.id === 'happiness' && f.type === 'number')
  const hv = happy ? data.fs.happiness.vals : []
  const bestDay = hv.length ? hv.reduce((a, x) => (x.n > a.n ? x : a)) : null
  const worstDay = hv.length > 1 ? hv.reduce((a, x) => (x.n < a.n ? x : a)) : null
  const textField = fields.find(f => f.type === 'text')
  const why = d => (textField && days[d]?.[textField.id]) || ''

  const rkey = mode === 'month' ? monthKey(range.start) : mode === 'week' ? weekKey(range.start) : mode === 'year' ? yearKey(range.start.slice(0, 4)) : null
  const hasPrev = !!prev && prev.tracked > 0

  if (cur.tracked === 0) return <div className="empty">No time logged in this period.</div>
  return (
    <div className="recap">
      <section className="card">
        <div className="recap-hero">
          <div><span className="dim">tracked</span><strong className="hero">{fmtH(cur.tracked)}</strong><Delta cur={cur.tracked} prev={prev?.tracked || 0} hasPrev={hasPrev} /></div>
          <div><span className="dim">days logged</span><strong className="hero">{data.logged}<small> / {data.elapsed}</small></strong><span className="dim">longest streak {data.best} day{data.best === 1 ? '' : 's'}</span></div>
          <div><span className="dim">per logged day</span><strong className="hero">{fmtH(cur.tracked / Math.max(1, data.logged))}</strong><span className="dim">not logged yet: {fmtH(cur.unlogged)}</span></div>
        </div>
      </section>

      <section className="card">
        <h3>Time by genre{prev ? (mode === 'custom' ? ' · vs the period just before' : ' · vs previous ' + mode) : ''}</h3>
        <div className="ranked recap-rank">
          {keys.map(k => {
            const s = cur.series.find(x => x.key === k), p = prevMap.get(k), m = meta(k)
            return (
              <div key={k} className="rank-row recap-row">
                <i className="rk-sw" style={{ background: m.color }} />
                <span className="rk-name">{m.name}</span>
                <span className="rk-bar"><b style={{ width: `${((s?.total || 0) / max) * 100}%`, background: m.color }} /></span>
                <span className="rk-val"><strong>{fmtH(s?.total || 0)}</strong> {s ? pct(s.pct) : '0%'}</span>
                {prev && <span className="rk-delta"><Delta cur={s?.total || 0} prev={p?.total || 0} hasPrev={hasPrev} /></span>}
              </div>
            )
          })}
        </div>
      </section>

      <section className="card">
        <h3>Top categories</h3>
        <div className="top-cats">
          {curCat.series.slice(0, 6).map(s => (
            <span key={s.key} className="top-cat"><i style={{ background: s.color }} />{s.name} <strong>{fmtH(s.total)}</strong></span>
          ))}
        </div>
      </section>

      {fields.some(f => f.type !== 'text' && data.fs[f.id]?.n) && (
        <section className="card">
          <h3>Your fields</h3>
          <div className="recap-fields">
            {fields.filter(f => f.type !== 'text' && data.fs[f.id]?.n).map(f => {
              const s = data.fs[f.id], p = data.pfs?.[f.id]
              return f.type === 'number' ? (
                <div key={f.id} className="rf"><span className="dim">{f.name} · avg</span><strong>{num(s.avg)}</strong>
                  {p?.n ? <Delta cur={s.avg} prev={p.avg} fmt={num} /> : <span className="dim">{s.n} entr{s.n === 1 ? 'y' : 'ies'}</span>}</div>
              ) : (
                <div key={f.id} className="rf"><span className="dim">{f.name}</span><strong>{s.yes}<small> / {s.answered} ✓</small></strong>
                  {s.neutral > 0 && <span className="dim">{s.neutral} neutral</span>}
                  {p?.n ? <span className="dim">before: {p.yes} / {p.answered}</span> : null}</div>
              )
            })}
          </div>
        </section>
      )}

      {(bestDay || worstDay) && (
        <section className="card">
          <h3>Highlights</h3>
          {bestDay && <div className="rc-line"><span className="rc-line-t">Happiest day</span><b>{dayName(bestDay.d).slice(0, 3)} {bestDay.d} · {num(bestDay.n)}</b> {why(bestDay.d) && <span className="dim">— {why(bestDay.d)}</span>}</div>}
          {worstDay && worstDay.d !== bestDay?.d && <div className="rc-line"><span className="rc-line-t">Lowest day</span><b>{dayName(worstDay.d).slice(0, 3)} {worstDay.d} · {num(worstDay.n)}</b> {why(worstDay.d) && <span className="dim">— {why(worstDay.d)}</span>}</div>}
        </section>
      )}

      {rkey && (
        <section className="card">
          <h3>Reflection</h3>
          <textarea rows={4} value={reflections[rkey] || ''} onChange={e => setReflection(rkey, e.target.value)} placeholder={`How was this ${mode}?`} />
        </section>
      )}
    </div>
  )
}
