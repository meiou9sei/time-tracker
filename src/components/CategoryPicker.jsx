import { useState } from 'react'

// Two-step picker for touch: colour chips with just the genre number, then (once you tap one)
// only that genre's categories with a Back button. Picking a category returns to the chips.
export default function CategoryPicker({ genres, lookup, onPick, recent = [] }) {
  const [open, setOpen] = useState(null)
  const genre = genres.find(g => g.id === open)
  const pick = id => { setOpen(null); onPick(id) }

  if (genre) {
    return (
      <div className="picker">
        <div className="picker-row">
          <button className="back" onClick={() => setOpen(null)}>← Back</button>
          <span className="sub-title"><i style={{ background: genre.color }} />{genre.id} {genre.name}</span>
        </div>
        {genre.desc && <div className="picker-desc">{genre.desc}</div>}
        <div className="picker-row subs">
          {genre.subs.map(s => <CatButton key={s.id} cat={lookup[s.id]} id={s.id} onClick={() => pick(s.id)} />)}
        </div>
      </div>
    )
  }
  return (
    <div className="picker">
      {recent.length > 0 && (
        <div className="picker-row">
          <span className="picker-label">recent</span>
          {recent.map(id => <CatButton key={id} cat={lookup[id]} id={id} onClick={() => pick(id)} />)}
        </div>
      )}
      <div className="picker-row">
        {genres.map(g => {
          const c = lookup[g.subs[0]?.id]
          return (
            <button key={g.id} className="genre-chip num" title={g.desc ? `${g.name}: ${g.desc}` : g.name} aria-label={`${g.id} ${g.name}`}
              style={{ background: g.color, color: c ? c.fg : '#fff' }} onClick={() => setOpen(g.id)}>
              {g.id}
            </button>
          )
        })}
        <button className="genre-chip clear" onClick={() => pick('')}>✕ clear</button>
      </div>
    </div>
  )
}

export function CatButton({ cat, id, onClick }) {
  if (!cat) return <button className="cat-btn" onClick={onClick}>{id}</button>
  return (
    <button className="cat-btn" style={{ background: cat.color, color: cat.fg }} onClick={onClick} title={cat.desc || undefined}>
      <b>{cat.id}</b> {cat.name}
      {cat.desc && <small className="cat-desc">{cat.desc}</small>}
    </button>
  )
}
