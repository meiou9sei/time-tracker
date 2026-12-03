// One search across everything you've written: daily notes, cell notes, reflections, the scratchpad, and category names/descriptions.
// Every word you type has to appear (in any order, any case) somewhere in an item's text or its date/label.
import { SLOTS, dayName, slotLabel, shortDate } from './time.js'

export const tokens = q => q.toLowerCase().split(/\s+/).filter(Boolean)
const has = (text, toks) => { const t = String(text || '').toLowerCase(); return toks.every(k => t.includes(k)) }

// A short piece of `text` around the first match.
export function snippet(text, toks, before = 40, after = 100) {
  const t = String(text || '').replace(/\s+/g, ' ').trim()
  const low = t.toLowerCase()
  let at = -1
  for (const k of toks) { const i = low.indexOf(k); if (i >= 0 && (at < 0 || i < at)) at = i }
  if (at < 0) return t.slice(0, before + after) + (t.length > before + after ? '…' : '')
  const a = Math.max(0, at - before), b = Math.min(t.length, at + after)
  return (a > 0 ? '…' : '') + t.slice(a, b) + (b < t.length ? '…' : '')
}

const refLabel = key => {
  const [kind, rest] = [key[0], key.slice(2)]
  if (kind === 'y') return `${rest} reflection`
  if (kind === 'm') return `${new Date(rest + '-01T00:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} reflection`
  return `Week of ${shortDate(rest)}, ${rest.slice(0, 4)}`
}

export function searchAll({ q, days, reflections = {}, notes = '', genres = [], fields = [], lookup = {} }) {
  const toks = tokens(q)
  if (!toks.length) return []
  const noteIdx = fields.findIndex(f => f.id === 'notes')
  const groups = []

  const daily = []
  for (const date of Object.keys(days).sort().reverse()) {
    const text = String(days[date].notes ?? '').trim()
    if (text && has(`${date} ${dayName(date)} ${text}`, toks)) daily.push({ id: 'd' + date, label: `${dayName(date).slice(0, 3)} ${date}`, text, open: { type: 'cell', date, col: SLOTS + Math.max(0, noteIdx) } })
  }
  groups.push({ key: 'daily', title: 'Daily notes', items: daily })

  const cell = []
  for (const date of Object.keys(days).sort().reverse()) {
    const c = days[date]._c
    if (!c) continue
    for (const [k, text] of Object.entries(c)) {
      const isSlot = /^\d+$/.test(k)
      const i = isSlot ? +k : fields.findIndex(f => f.id === k)
      if (i < 0) continue
      const id = isSlot ? days[date].slots?.[i] : ''
      const cat = id ? lookup[id] : null
      const where = isSlot ? slotLabel(i) : fields[i].name
      if (has(`${date} ${where} ${cat ? `${cat.id} ${cat.name}` : ''} ${text}`, toks))
        cell.push({ id: `c${date}${k}`, label: `${dayName(date).slice(0, 3)} ${date} · ${where}${cat ? ` · ${cat.id} ${cat.name}` : ''}`, text, open: { type: 'cell', date, col: isSlot ? i : SLOTS + i } })
    }
  }
  groups.push({ key: 'cells', title: 'Cell notes', items: cell })

  const refl = Object.entries(reflections).filter(([k, v]) => v && has(`${refLabel(k)} ${v}`, toks))
    .sort((a, b) => b[0].slice(2).localeCompare(a[0].slice(2)))
    .map(([k, v]) => ({ id: 'r' + k, label: refLabel(k), text: v, open: { type: 'year', year: Number(k.slice(2, 6)) } }))
  groups.push({ key: 'reflections', title: 'Reflections', items: refl })

  const pad = String(notes).split('\n').map(l => l.trim()).filter(l => l && has(l, toks)).slice(0, 8)
    .map((l, i) => ({ id: 's' + i, label: 'Scratchpad', text: l, open: { type: 'scratch' } }))
  groups.push({ key: 'scratch', title: 'Scratchpad', items: pad })

  const cats = []
  for (const g of genres) {
    if (has(`${g.id} ${g.name} ${g.desc || ''}`, toks)) cats.push({ id: 'g' + g.id, label: `${g.id} ${g.name}`, text: g.desc || '', open: { type: 'category' } })
    for (const s of g.subs) if (has(`${s.id} ${s.name} ${s.desc || ''}`, toks)) cats.push({ id: 'k' + s.id, label: `${s.id} ${s.name}`, text: s.desc || '', open: { type: 'category' } })
  }
  groups.push({ key: 'categories', title: 'Categories', items: cats })

  return groups.filter(g => g.items.length)
}
