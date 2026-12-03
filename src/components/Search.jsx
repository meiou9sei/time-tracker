import { useEffect, useMemo, useRef, useState } from 'react'
import { searchAll, snippet, tokens } from '../utils/search.js'
import Highlight from './Highlight.jsx'

const PER_GROUP = 8

// One search box for everything (Ctrl/⌘+K anywhere). ↑ ↓ to choose, Enter to open, Esc to close.
export default function Search({ data, onOpen, onClose }) {
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const [all, setAll] = useState({})                    // groups expanded with "show all"
  const input = useRef()
  useEffect(() => { input.current?.focus() }, [])

  const toks = tokens(q)
  const groups = useMemo(() => searchAll({ q, ...data }), [q, data])
  const flat = groups.flatMap(g => (all[g.key] ? g.items : g.items.slice(0, PER_GROUP)).map(it => ({ ...it, group: g.key })))
  useEffect(() => { setIdx(0) }, [q])
  useEffect(() => { document.querySelector('.sr-item.hi')?.scrollIntoView?.({ block: 'nearest' }) }, [idx])

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(i => Math.min(flat.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(i => Math.max(0, i - 1)) }
    else if (e.key === 'Enter' && flat[idx]) { e.preventDefault(); onOpen(flat[idx].open) }
  }
  let n = -1
  return (
    <div className="search-back" onPointerDown={onClose}>
      <div className="search-box" role="dialog" aria-label="Search" onPointerDown={e => e.stopPropagation()}>
        <input ref={input} type="search" value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKey} aria-label="Search everything"
          placeholder="Search notes, reflections, categories…" autoComplete="off" spellCheck={false} />
        <div className="sr-list">
          {!toks.length && <div className="sr-hint">Searches your daily notes, cell notes, reflections, scratchpad, and category names &amp; descriptions.</div>}
          {toks.length > 0 && !groups.length && <div className="sr-hint">Nothing found for “{q}”.</div>}
          {groups.map(g => {
            const items = all[g.key] ? g.items : g.items.slice(0, PER_GROUP)
            return (
              <div key={g.key} className="sr-group">
                <div className="sr-title">{g.title} <small>{g.items.length}</small></div>
                {items.map(it => {
                  n++
                  const mine = n
                  return (
                    <button key={it.id} className={'sr-item' + (mine === idx ? ' hi' : '')} onMouseEnter={() => setIdx(mine)} onClick={() => onOpen(it.open)}>
                      <span className="sr-label"><Highlight text={it.label} tokens={toks} /></span>
                      {it.text && <span className="sr-text"><Highlight text={snippet(it.text, toks)} tokens={toks} /></span>}
                    </button>
                  )
                })}
                {!all[g.key] && g.items.length > PER_GROUP && <button className="sr-more" onClick={() => setAll(a => ({ ...a, [g.key]: true }))}>Show all {g.items.length}</button>}
              </div>
            )
          })}
        </div>
        <div className="sr-foot"><kbd>↑</kbd> <kbd>↓</kbd> choose · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</div>
      </div>
    </div>
  )
}
