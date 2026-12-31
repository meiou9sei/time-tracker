import { useEffect, useRef, useState } from 'react'

// Editor for one cell's note. Ctrl/Cmd+Enter saves, Esc cancels. Bottom sheet on narrow screens.
export default function NotePopover({ title, subtitle, initial, anchor, onSave, onClose }) {
  const [text, setText] = useState(initial)
  const ta = useRef()
  useEffect(() => { ta.current.focus(); ta.current.setSelectionRange(text.length, text.length) }, [])   // eslint-disable-line

  const below = anchor.bottom + 230 < window.innerHeight
  const style = {
    left: Math.max(4, Math.min(anchor.left, window.innerWidth - 316)),
    ...(below ? { top: anchor.bottom + 2 } : { bottom: window.innerHeight - anchor.top + 2 }),
  }
  const onKeyDown = e => {
    if (e.key === 'Escape') { e.preventDefault(); onClose() }
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onSave(text) }
  }
  // Clicking away with unsaved changes asks first (OK = save, Cancel = discard); with no changes it just closes.
  const clickAway = () => {
    if (text.trim() === (initial || '').trim()) return onClose()
    if (confirm('Save your changes to this note?\n\nOK = save it, Cancel = discard the changes.')) onSave(text)
    else onClose()
  }
  return (
    <div className="dd-back" onPointerDown={clickAway}>
      <div className="dd note-pop" style={style} onPointerDown={e => e.stopPropagation()}>
        <div className="note-head"><b>{title}</b>{subtitle && <span>{subtitle}</span>}</div>
        <textarea ref={ta} rows={5} value={text} onChange={e => setText(e.target.value)} onKeyDown={onKeyDown}
          placeholder="what did you do?" />
        <div className="note-actions">
          {initial && <button onClick={() => onSave('')}>Delete</button>}
          <span className="dim">Ctrl+Enter to save</span>
          <button onClick={onClose}>Cancel</button>
          <button className="on" onClick={() => onSave(text)}>Save</button>
        </div>
      </div>
    </div>
  )
}
