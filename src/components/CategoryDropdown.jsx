import { useEffect, useMemo, useRef, useState } from 'react'
import { resolveTyped } from '../utils/categories.js'

// Searchable category list. Type to filter (by id like "8.1" or by name), ↑/↓ to move,
// Enter/Tab to pick, Esc to close. On narrow screens CSS turns it into a bottom sheet.
export default function CategoryDropdown({ genres, lookup, initialQuery = '', anchor, onPick, onClose, numeric = false, onToggleKeyboard }) {
  const [q, setQ] = useState(initialQuery)
  const [hi, setHi] = useState(0)
  const inputRef = useRef()
  const listRef = useRef()
  const picked = useRef(false), blurTimer = useRef()
  const [kb, setKb] = useState(null)             // phone: how much of the screen the on-screen keyboard covers, so the sheet sits above it
  const pick = (id, dir) => { picked.current = true; clearTimeout(blurTimer.current); onPick(id, dir) }
  useEffect(() => () => clearTimeout(blurTimer.current), [])
  useEffect(() => {
    const v = window.visualViewport
    if (!v) return
    const f = () => setKb({ gap: Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop)), h: Math.round(v.height) })
    f(); v.addEventListener('resize', f); v.addEventListener('scroll', f)
    return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f) }
  }, [])

  const items = useMemo(() => {
    const all = genres.flatMap(g => g.subs.map(s => lookup[s.id])).filter(Boolean)
    const s = q.trim().toLowerCase()
    const digitsOnly = /^\d{2,}$/.test(s)
    if (!s) return [{ id: '', name: '(clear cell)', color: '#2a2a32', fg: '#aaa' }, ...all]
    const score = c => {
      const id = c.id.toLowerCase(), n = c.name.toLowerCase()
      if (id === s) return 0
      if (digitsOnly && id.replace(/\./g, '') === s) return 0.5      // "42" means 4.2
      if (id.startsWith(s)) return 1
      if (n.startsWith(s)) return 2
      if (n.includes(s)) return 3
      if (id.includes(s)) return 4
      return -1
    }
    return all.map((c, i) => [score(c), i, c]).filter(x => x[0] >= 0)
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2])
  }, [q, genres, lookup])

  useEffect(() => {
    const el = inputRef.current
    el.focus({ preventScroll: true })
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])
  useEffect(() => { setHi(0) }, [q])
  useEffect(() => { listRef.current?.children[hi]?.scrollIntoView({ block: 'nearest' }) }, [hi])

  // The "Done" button on a phone keyboard just closes the keyboard (no Enter key), so when the box loses focus with exactly a
  // category typed (like 3.5), fill it. Waits a moment so a tap on a list row (or the 123/ABC button) wins.
  const onBlur = () => {
    const t = q.trim().toLowerCase()
    if (!t || picked.current) return
    clearTimeout(blurTimer.current)
    blurTimer.current = setTimeout(() => {
      if (picked.current || document.activeElement === inputRef.current) return
      const id = resolveTyped(lookup, t)
      if (id) pick(id, 1)
    }, 150)
  }

  const onKeyDown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(items.length - 1, h + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)) }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); if (items[hi]) pick(items[hi].id, e.key === 'Tab' && e.shiftKey ? -1 : 1) }  // Shift+Tab picks, then moves left
    else if (e.key === 'Escape') { e.preventDefault(); onClose() }
  }

  const below = anchor.bottom + 300 < window.innerHeight
  const offscreen = anchor.bottom < 0 || anchor.top > window.innerHeight          // the cell was scrolled away: float the list near the top
  const style = {
    left: Math.max(4, Math.min(anchor.left, window.innerWidth - 276)),
    ...(offscreen ? { top: 70 } : below ? { top: anchor.bottom + 2 } : { bottom: window.innerHeight - anchor.top + 2 }),
  }

  return (
    <div className="dd-back" onPointerDown={onClose}>
      <div className="dd" style={kb ? { ...style, '--kb': kb.gap + 'px', '--vvh': kb.h + 'px' } : style} onPointerDown={e => e.stopPropagation()}>
        <div className="dd-top">
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKeyDown} onBlur={onBlur} enterKeyHint="done"
            inputMode={numeric ? 'decimal' : 'text'} placeholder={numeric ? 'type 81 or 8.1…' : 'type 81 or 8.1, or a name…'} autoComplete="off" spellCheck={false} />
          {onToggleKeyboard && (
            <button className="dd-kb" onMouseDown={e => e.preventDefault()} title="Switch between number keypad and full keyboard"
              onClick={() => { onToggleKeyboard(); setTimeout(() => { inputRef.current?.blur(); inputRef.current?.focus() }, 0) }}>
              {numeric ? 'ABC' : '123'}
            </button>
          )}
        </div>
        <div className="dd-list" ref={listRef}>
          {items.length === 0 && <div className="dd-empty">no match</div>}
          {items.map((c, i) => (
            <div key={c.id || 'clear'} className={'dd-item' + (i === hi ? ' hi' : '')}
              onMouseDown={e => e.preventDefault()} onClick={() => pick(c.id, 1)} onMouseEnter={() => setHi(i)}>
              <span className="dd-sw" style={{ background: c.color }} />
              <span className="dd-txt"><span><b>{c.id}</b> {c.name}</span>{c.desc && <small className="dd-desc">{c.desc}</small>}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
