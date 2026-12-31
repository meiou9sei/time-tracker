import { useEffect, useMemo, useRef, useState } from 'react'
import { SLOTS, slotLabel, dayName, dateRange, today, parseISO, toISO, currentSlot } from '../utils/time.js'
import { useNow } from '../utils/chart.js'
import { dayColors, tint } from '../utils/dayStyle.js'
import { anchorForYear } from '../utils/stats.js'
import { getCell, normalizeValue, nextYesNo, yesNoGlyph, yesNoOpts, yesNoWord } from '../utils/cells.js'
import { jumpTarget } from '../utils/jump.js'
import { gradientStyle, textFillStyle } from '../utils/gradient.js'
import CategoryDropdown from './CategoryDropdown.jsx'
import NotePopover from './NotePopover.jsx'
import { outOfView } from '../utils/view.js'
import { exportMonth } from '../utils/image.js'
import { monthKey } from '../utils/reflect.js'

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const mod = (n, m) => ((n % m) + m) % m
const home = (dates, anchor) => {
  const i = dates.indexOf(today())
  if (i >= 0) { const c = Math.max(0, currentSlot() - 1); return { ar: i, ac: c, fr: i, fc: c } }
  const r = Math.max(0, dates.indexOf(anchor))
  return { ar: r, ac: 0, fr: r, fc: 0 }
}

// Where a fill-handle drag extends to (one axis only, like Sheets).
function fillExt(rc, to) {
  if (!to) return null
  const { r1, r2, c1, c2 } = rc
  const dr = to.r > r2 ? to.r - r2 : to.r < r1 ? to.r - r1 : 0
  const dc = to.c > c2 ? to.c - c2 : to.c < c1 ? to.c - c1 : 0
  if (!dr && !dc) return null
  if (Math.abs(dr) >= Math.abs(dc)) return dr > 0 ? { r1: r2 + 1, r2: to.r, c1, c2 } : { r1: to.r, r2: r1 - 1, c1, c2 }
  return dc > 0 ? { r1, r2, c1: c2 + 1, c2: to.c } : { r1, r2, c1: to.c, c2: c1 - 1 }
}

// Small bubble beside a cell showing its note (to the right if there's room, else the left).
function NotePeek({ rect, text }) {
  const roomR = window.innerWidth - rect.right - 12, roomL = rect.left - 12
  const right = roomR >= Math.min(220, roomL)
  const style = { top: Math.max(4, Math.min(rect.top, window.innerHeight - 110)), maxWidth: Math.max(120, Math.min(280, right ? roomR : roomL)),
    ...(right ? { left: rect.right + 6 } : { right: window.innerWidth - rect.left + 6 }) }
  return <div className="note-peek" style={style}>{text}</div>
}

export default function Grid({ genres, lookup, days, applyCells, undo, redo, jump, clearJump, viewYear, dayStyle, fields, startDate, reflections = {}, catKb = 'number', setCatKb, shiftNote = true }) {
  const jump0 = useRef(jump).current
  const mounted = useRef(false)
  const [anchor0] = useState(() => (jump0 ? jump0.date : anchorForYear(viewYear, days, startDate)))
  const [ym, setYm] = useState(() => { const n = parseISO(anchor0); return [n.getFullYear(), n.getMonth()] })
  const now = useNow(15000)
  const dates = useMemo(() => {
    const [y, m] = ym
    return dateRange(toISO(new Date(y, m, 1)), toISO(new Date(y, m + 1, 0)))
  }, [ym])
  const NR = dates.length
  const NC = SLOTS + fields.length

  const [sel, setSel] = useState(() => {
    if (!jump0) return home(dates, anchor0)
    const r = Math.max(0, dates.indexOf(jump0.date))
    return { ar: r, ac: jump0.col, fr: r, fc: jump0.col }
  })   // anchor (ar,ac) + focus/active (fr,fc)
  const [note, setNote] = useState(null)              // cell note editor { r, c, anchor }
  const [peek, setPeek] = useState(null)              // hover/touch preview of a cell's note { r, c, rect, touch }
  const hoverTd = useRef(null)
  const hoverTimer = useRef()
  const [dd, setDd] = useState(null)                  // category dropdown { q, anchor }
  const [floating, setFloating] = useState(false)    // the cell you're typing in is scrolled out of sight: show its editor floating on screen
  const [edit, setEdit] = useState(null)              // inline editor for field cells { value }
  const [fillTo, setFillTo] = useState(null)
  const [selectMode, setSelectMode] = useState(false) // touch: drag selects instead of scrolling

  const box = useRef()
  const drag = useRef(null)          // 'select' | 'fill' | null
  const fillRef = useRef(null)
  const clip = useRef('')
  const lastType = useRef('mouse')
  const editDone = useRef(false)
  const latest = useRef({})

  const rc = { r1: Math.min(sel.ar, sel.fr), r2: Math.max(sel.ar, sel.fr), c1: Math.min(sel.ac, sel.fc), c2: Math.max(sel.ac, sel.fc) }
  const ext = fillExt(rc, fillTo)
  const single = rc.r1 === rc.r2 && rc.c1 === rc.c2

  const fieldAt = c => (c >= SLOTS ? fields[c - SLOTS] : null)
  const colKey = c => (c < SLOTS ? c : fields[c - SLOTS]?.id)          // slot index, or the field's id
  const getVal = (r, c) => (colKey(c) === undefined ? '' : getCell(days[dates[r]], colKey(c)))
  // A cell change, validated against the column type; null if the value doesn't fit (cell left alone).
  const change = (r, c, raw) => {
    const f = fieldAt(c)
    const value = f ? normalizeValue(f, raw) : raw
    return value === null ? null : { date: dates[r], col: colKey(c), value }
  }
  const noteCol = c => '#' + colKey(c)
  const getNote = (r, c) => getCell(days[dates[r]], noteCol(c))
  const openNote = (r = sel.fr, c = sel.fc, el) => {
    const b = (el || cellEl(r, c))?.getBoundingClientRect() || { left: 20, top: 120, bottom: 140 }
    setNote({ r, c, anchor: { left: b.left, top: b.top, bottom: b.bottom } })
  }
  const saveNote = text => {
    if (!note) return
    applyCells([{ date: dates[note.r], col: noteCol(note.c), value: text.trim() }])
    setNote(null); focusGrid()
  }
  const noteTitle = n => `${dayName(dates[n.r]).slice(0, 3)} ${dates[n.r].slice(5)} · ${n.c < SLOTS ? slotLabel(n.c) : fields[n.c - SLOTS]?.name}`
  const addChange = (arr, r, c, raw) => { const ch = change(r, c, raw); if (ch) arr.push(ch) }
  const focusGrid = () => box.current?.focus({ preventScroll: true })
  const cellEl = (r, c) => box.current?.querySelector(`td[data-r="${r}"][data-c="${c}"]`)
  // Phone: while you type (category list or a field), keep the cell you're editing visible above the sheet / on-screen keyboard
  useEffect(() => {
    if (!(dd || edit) || !window.matchMedia?.('(max-width: 700px)').matches) return
    const v = window.visualViewport
    const reveal = () => {
      const el = cellEl(sel.fr, sel.fc)
      if (!el) return
      const r = el.getBoundingClientRect(), sheet = document.querySelector('.grid-view .dd')
      const vTop = v?.offsetTop || 0, vH = v?.height || window.innerHeight
      const bottom = sheet ? sheet.getBoundingClientRect().top - 8 : vTop + vH - 8
      const top = vTop + 56                                          // below the sticky title bar
      if (r.bottom > bottom || r.top < top) window.scrollBy(0, r.top - (top + Math.max(0, bottom - top - r.height) / 2))
    }
    const timers = [setTimeout(reveal, 30), setTimeout(reveal, 350)]
    v?.addEventListener('resize', reveal)
    return () => { timers.forEach(clearTimeout); v?.removeEventListener('resize', reveal) }
  }, [dd, edit != null, sel.fr, sel.fc])

  // Typing in a cell you've scrolled away from doesn't scroll back to it: the editor floats on screen instead (not on phones, which
  // keep the cell visible above the keyboard instead).
  useEffect(() => {
    if (!edit) { setFloating(false); return }
    const check = () => {
      const el = cellEl(sel.fr, sel.fc), bx = box.current
      if (!el || !bx || window.matchMedia?.('(max-width: 700px)').matches) return setFloating(false)
      setFloating(outOfView(el.getBoundingClientRect(), bx.getBoundingClientRect(), window.innerHeight, window.innerWidth))
    }
    check()
    window.addEventListener('scroll', check, true); window.addEventListener('resize', check)
    return () => { window.removeEventListener('scroll', check, true); window.removeEventListener('resize', check) }
  }, [edit != null, sel.fr, sel.fc])   // eslint-disable-line

  useEffect(() => { clearJump?.() }, [])   // eslint-disable-line
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return }   // first render already placed the cursor
    setSel(home(dates)); setDd(null); setEdit(null)
  }, [ym])   // eslint-disable-line
  const firstScroll = useRef(true)
  useEffect(() => {
    const el = cellEl(sel.fr, sel.fc)
    if (!el) return
    el.scrollIntoView({ block: firstScroll.current ? 'center' : 'nearest', inline: 'nearest' })   // first time: put today mid-screen
    firstScroll.current = false
  }, [sel.fr, sel.fc, dates]) // eslint-disable-line

  const moveTo = (r, c, extend = false) => {
    r = clamp(r, 0, NR - 1); c = clamp(c, 0, NC - 1)
    setSel(s => (extend ? { ...s, fr: r, fc: c } : { ar: r, ac: c, fr: r, fc: c }))
  }
  const stepMonth = n => setYm(([y, m]) => { const d = new Date(y, m + n, 1); return [d.getFullYear(), d.getMonth()] })

  // ---- editing -------------------------------------------------------------------
  const openDd = (q = '') => {
    if (sel.fc >= SLOTS) return
    const r = cellEl(sel.fr, sel.fc)?.getBoundingClientRect() || { left: 20, top: 120, bottom: 140 }
    setDd({ q, anchor: { left: r.left, top: r.top, bottom: r.bottom } })
  }
  const pickCategory = (id, dir = 1) => {
    const changes = []
    for (let r = rc.r1; r <= rc.r2; r++)
      for (let c = rc.c1; c <= Math.min(rc.c2, SLOTS - 1); c++) changes.push({ date: dates[r], col: c, value: id })
    applyCells(changes)
    setDd(null)
    if (single) moveTo(sel.fr, sel.fc + dir)
    focusGrid()
  }
  const startEdit = initial => {
    editDone.current = false
    setEdit({ value: initial ?? String(getVal(sel.fr, sel.fc)) })
  }
  const endEdit = (save, dr, dc) => {
    if (editDone.current) return
    editDone.current = true
    if (save && edit) { const ch = change(sel.fr, sel.fc, edit.value); if (ch) applyCells([ch]) }
    setEdit(null)
    if (dr || dc) moveTo(sel.fr + dr, sel.fc + dc)
    focusGrid()
  }
  // Yes/No cells: set (or cycle) every selected Yes/No cell
  const setYesNo = v => {
    const ch = []
    for (let r = rc.r1; r <= rc.r2; r++) for (let c = rc.c1; c <= rc.c2; c++) if (fieldAt(c)?.type === 'yesno') addChange(ch, r, c, v)
    applyCells(ch)
  }
  const cycleYesNo = () => setYesNo(nextYesNo(getVal(sel.fr, sel.fc), fieldAt(sel.fc)))
  const startTyping = key => {
    const f = fieldAt(sel.fc)
    if (!f) return openDd(key)
    if (f.type === 'yesno') {
      const k = key.toLowerCase()
      if (['y', '1', 'o'].includes(k)) { setYesNo('y'); if (single) moveTo(sel.fr + 1, sel.fc) }            // y, 1 or o = yes
      else if (['m', '2', '-'].includes(k) && yesNoOpts(f).neutral) { setYesNo('m'); if (single) moveTo(sel.fr + 1, sel.fc) }   // m, 2 or - = neutral (purple)
      else if (['n', '0', 'x'].includes(k)) { setYesNo('n'); if (single) moveTo(sel.fr + 1, sel.fc) }          // n, 0 or x = no
      else if (k === ' ') cycleYesNo()
      return
    }
    if (f.type === 'number' && !/[0-9.\-]/.test(key)) return
    startEdit(key)
  }
  const enter = () => {
    const f = fieldAt(sel.fc)
    if (!f) openDd('')
    else if (f.type === 'yesno') cycleYesNo()
    else startEdit()
  }

  const clearSel = () => {
    const ch = []
    for (let r = rc.r1; r <= rc.r2; r++) for (let c = rc.c1; c <= rc.c2; c++) addChange(ch, r, c, '')
    applyCells(ch)
  }

  // ---- clipboard (TSV, same as Google Sheets) ---------------------------------------
  const selText = () => {
    const rows = []
    for (let r = rc.r1; r <= rc.r2; r++) {
      const row = []
      for (let c = rc.c1; c <= rc.c2; c++) { const v = String(getVal(r, c)); row.push((fieldAt(c)?.type === 'yesno' ? yesNoWord(v) : v).replace(/[\t\r\n]+/g, ' ')) }
      rows.push(row.join('\t'))
    }
    return rows.join('\n')
  }
  const doCopy = () => {
    clip.current = selText()
    navigator.clipboard?.writeText(clip.current).catch(() => {})
  }
  const pasteText = text => {
    const rows = text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t'))
    if (!text) return
    const ch = []
    if (rows.length === 1 && rows[0].length === 1 && !single) {      // one value -> fill whole selection
      for (let r = rc.r1; r <= rc.r2; r++) for (let c = rc.c1; c <= rc.c2; c++) addChange(ch, r, c, rows[0][0])
      applyCells(ch)
      return
    }
    let maxR = rc.r1, maxC = rc.c1
    rows.forEach((row, i) => row.forEach((v, j) => {
      const r = rc.r1 + i, c = rc.c1 + j
      if (r >= NR || c >= NC) return
      addChange(ch, r, c, v)
      maxR = Math.max(maxR, r); maxC = Math.max(maxC, c)
    }))
    applyCells(ch)
    setSel({ ar: rc.r1, ac: rc.c1, fr: maxR, fc: maxC })
  }
  const doPaste = async () => {
    let text = clip.current
    try { const t = await navigator.clipboard?.readText(); if (t) text = t } catch { /* use internal clipboard */ }
    pasteText(text)
  }

  const fill = dir => {           // Ctrl+D / Ctrl+R
    const ch = []
    if (dir === 'down') { for (let r = rc.r1 + 1; r <= rc.r2; r++) for (let c = rc.c1; c <= rc.c2; c++) addChange(ch, r, c, getVal(rc.r1, c)) }
    else { for (let c = rc.c1 + 1; c <= rc.c2; c++) for (let r = rc.r1; r <= rc.r2; r++) addChange(ch, r, c, getVal(r, rc.c1)) }
    applyCells(ch)
  }
  const performFill = () => {
    const e = fillExt(rc, fillRef.current)
    if (!e) return
    const R = rc.r2 - rc.r1 + 1, C = rc.c2 - rc.c1 + 1, ch = []
    for (let r = e.r1; r <= e.r2; r++)
      for (let c = e.c1; c <= e.c2; c++)
        addChange(ch, r, c, getVal(rc.r1 + mod(r - rc.r1, R), rc.c1 + mod(c - rc.c1, C)))
    applyCells(ch)
    setSel({ ar: Math.min(rc.r1, e.r1), ac: Math.min(rc.c1, e.c1), fr: Math.max(rc.r2, e.r2), fc: Math.max(rc.c2, e.c2) })
  }
  latest.current = { performFill }

  useEffect(() => {
    const up = () => {
      if (drag.current === 'fill') latest.current.performFill()
      drag.current = null; fillRef.current = null; setFillTo(null)
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up) }
  }, [])

  // ---- keyboard ------------------------------------------------------------------------
  const onKeyDown = e => {
    if (e.target !== box.current) return
    const mk = e.ctrlKey || e.metaKey, k = e.key
    const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
    if (arrows[k]) {
      e.preventDefault()
      const [dr, dc] = arrows[k]
      // Ctrl/⌘ + arrow jumps like Google Sheets: to the end of a run of filled cells, or to the next filled cell
      const [r, c] = mk ? jumpTarget((a, b) => String(getVal(a, b) ?? '') !== '', sel.fr, sel.fc, dr, dc, NR, NC) : [sel.fr + dr, sel.fc + dc]
      moveTo(r, c, e.shiftKey)
    } else if (k === 'Tab') { e.preventDefault(); moveTo(sel.fr, sel.fc + (e.shiftKey ? -1 : 1)) }
    // e.code (the physical key) is used for the letter shortcuts because Option+letter types a different character on a Mac
    else if ((k === 'F2' && e.shiftKey) || (e.altKey && (e.code === 'KeyN' || (mk && e.code === 'KeyM'))) || (shiftNote && e.shiftKey && !mk && !e.altKey && e.code === 'KeyN')) { e.preventDefault(); openNote() }
    else if (k === 'Enter' || k === 'F2') { e.preventDefault(); enter() }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); clearSel() }
    else if (k === 'Home') { e.preventDefault(); moveTo(sel.fr, 0, e.shiftKey) }
    else if (k === 'End') { e.preventDefault(); moveTo(sel.fr, NC - 1, e.shiftKey) }
    else if (k === 'Escape') setSel(s => ({ ...s, ar: s.fr, ac: s.fc }))
    else if (mk && !e.altKey && (k.toLowerCase() === 'c' || k.toLowerCase() === 'x')) handoffCopy(k.toLowerCase() === 'x')
    else if (mk && !e.altKey && k.toLowerCase() === 'v') handoffPaste()
    else if (mk && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() }
    else if (mk && k.toLowerCase() === 'y') { e.preventDefault(); redo() }
    else if (mk && k.toLowerCase() === 'a') { e.preventDefault(); setSel({ ar: 0, ac: 0, fr: NR - 1, fc: NC - 1 }) }
    else if (mk && k.toLowerCase() === 'd') { e.preventDefault(); fill('down') }
    else if (mk && k.toLowerCase() === 'r') { e.preventDefault(); fill('right') }
    else if (!mk && !e.altKey && k.length === 1) { e.preventDefault(); startTyping(k) }
  }
  // Ctrl/⌘ + C / X / V. Browsers (Firefox especially) only send copy/paste events for editable elements or real text
  // selections, not for a plain focusable <div>. So we do what spreadsheets do: for a moment, move focus to a hidden
  // <textarea> holding the selection (copy/cut) or empty and waiting (paste), let the browser handle it natively, then
  // give focus back to the grid. We must NOT preventDefault on the keystroke.
  const clipBox = useRef()
  const clipTimer = useRef()                 // one pending "give focus back" timer at a time
  const handoffCopy = cut => {
    const ta = clipBox.current
    clearTimeout(clipTimer.current)
    clip.current = selText()
    ta.value = clip.current
    ta.focus(); ta.select()
    clipTimer.current = setTimeout(() => { ta.value = ''; if (cut) clearSel(); focusGrid() }, 0)      // runs after the browser has copied
  }
  const handoffPaste = () => {
    const ta = clipBox.current
    clearTimeout(clipTimer.current)
    ta.value = ''
    ta.focus()
    clipTimer.current = setTimeout(() => { if (document.activeElement === ta) focusGrid() }, 400)      // nothing arrived (empty clipboard / blocked): don't strand focus
  }
  const onClipPaste = e => {
    e.preventDefault()
    pasteText(e.clipboardData.getData('text/plain'))
    clipBox.current.value = ''
    clearTimeout(clipTimer.current)
    clipTimer.current = setTimeout(focusGrid, 0)
  }
  const onCopy = e => { if (e.target !== box.current) return; e.preventDefault(); clip.current = selText(); e.clipboardData.setData('text/plain', clip.current) }
  const onCut = e => { onCopy(e); if (e.target === box.current) clearSel() }
  const onPaste = e => { if (e.target !== box.current) return; e.preventDefault(); pasteText(e.clipboardData.getData('text/plain')) }

  // ---- pointer -------------------------------------------------------------------------
  const cellOf = e => { const td = e.target.closest?.('td[data-c]'); return td ? { r: +td.dataset.r, c: +td.dataset.c } : null }
  const onPointerDown = e => {
    lastType.current = e.pointerType
    if (e.target.tagName === 'INPUT') return
    const cell = cellOf(e)
    if (!cell || e.button !== 0) return
    if (e.pointerType === 'mouse' || selectMode) {
      e.preventDefault()
      drag.current = 'select'
      if (e.shiftKey) moveTo(cell.r, cell.c, true)
      else setSel({ ar: cell.r, ac: cell.c, fr: cell.r, fc: cell.c })
      focusGrid()
    }
  }
  const onPointerMove = e => {
    if (!drag.current) return
    const td = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('td[data-c]')
    if (!td) return
    const r = +td.dataset.r, c = +td.dataset.c
    if (drag.current === 'select') setSel(s => (s.fr === r && s.fc === c ? s : { ...s, fr: r, fc: c }))
    else { fillRef.current = { r, c }; setFillTo(f => (f && f.r === r && f.c === c ? f : { r, c })) }
  }
  const onClick = e => {          // touch taps: select; tap the active cell again to open the list
    if (lastType.current === 'mouse' || selectMode) return
    const cell = cellOf(e)
    if (!cell || e.target.tagName === 'INPUT') return
    if (single && cell.r === sel.fr && cell.c === sel.fc) enter()
    else { setSel({ ar: cell.r, ac: cell.c, fr: cell.r, fc: cell.c }); focusGrid() }
  }
  const onContextMenu = e => {          // right-click a cell = add/edit its note
    const cell = cellOf(e)
    if (!cell) return
    e.preventDefault()
    setSel({ ar: cell.r, ac: cell.c, fr: cell.r, fc: cell.c })
    openNote(cell.r, cell.c, e.target.closest('td'))
  }
  // Note preview: mouse = hover beside the cell; touch = shown beside the selected cell.
  const rectOf = el => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom } }
  const dropPeek = touchToo => setPeek(p => (p && (touchToo || !p.touch) ? null : p))
  const onPointerOver = e => {
    if (e.pointerType !== 'mouse' || drag.current) return
    const td = e.target.closest?.('td[data-c]') || null
    if (td === hoverTd.current) return
    hoverTd.current = td
    clearTimeout(hoverTimer.current)
    dropPeek(false)
    if (!td || !getNote(+td.dataset.r, +td.dataset.c)) return
    hoverTimer.current = setTimeout(() => setPeek({ r: +td.dataset.r, c: +td.dataset.c, rect: rectOf(td) }), 200)
  }
  const onPointerLeave = () => { hoverTd.current = null; clearTimeout(hoverTimer.current); dropPeek(false) }
  const onScroll = () => setPeek(p => {
    if (!p) return p
    const el = p.touch && cellEl(p.r, p.c)
    return el ? { ...p, rect: rectOf(el) } : null
  })
  useEffect(() => {
    if (lastType.current === 'mouse' || !single || note || dd || !getNote(sel.fr, sel.fc)) { dropPeek(true); return }
    const id = requestAnimationFrame(() => { const el = cellEl(sel.fr, sel.fc); if (el) setPeek({ r: sel.fr, c: sel.fc, touch: true, rect: rectOf(el) }) })
    return () => cancelAnimationFrame(id)
  }, [sel, days, note, dd])   // eslint-disable-line
  const onDoubleClick = e => { if (lastType.current === 'mouse' && cellOf(e) && e.target.tagName !== 'INPUT') enter() }
  const startFill = e => {
    e.stopPropagation(); e.preventDefault()
    drag.current = 'fill'; fillRef.current = { r: rc.r2, c: rc.c2 }
  }

  const inRect = (r, c, x) => x && r >= x.r1 && r <= x.r2 && c >= x.c1 && c <= x.c2
  const nowIso = toISO(now)
  const nowR = dates.indexOf(nowIso)
  const nowC = now.getHours() * 2 + (now.getMinutes() >= 30 ? 1 : 0)
  const nowFrac = ((now.getMinutes() % 30) * 60 + now.getSeconds()) / 1800
  const title = new Date(ym[0], ym[1], 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className={'grid-view' + (dd || edit ? ' typing' : '')}>
      <div className="grid-toolbar">
        <button onClick={() => stepMonth(-1)}>‹</button>
        <h2>{title}</h2>
        <button onClick={() => stepMonth(1)}>›</button>
        <div className="tools">
          <button className={selectMode ? 'on' : ''} onClick={() => setSelectMode(v => !v)} title="Touch: drag to select cells instead of scrolling">▢ Select</button>
          <button onClick={() => openDd('')}>Set</button>
          <button onClick={() => exportMonth({ year: ym[0], month: ym[1], dates, days, lookup, genres, startDate, reflection: reflections[monthKey(dates[0])] || '' })} title="Save this month as a PNG image">📷</button>
          <button onClick={() => openNote()} title={`Add or edit a note on the selected cell (${shiftNote ? 'Shift+N' : 'Alt+N'})`}>💬 Note</button>
          <button onClick={doCopy}>Copy</button>
          <button onClick={doPaste}>Paste</button>
          <button onClick={clearSel}>Clear</button>
        </div>
      </div>
      <div className="help">arrows move · type <b>8.1</b> or a name · Enter/⌄ opens list · Ctrl+C/V/Z · Ctrl+D/R fill · drag the corner square to fill · {shiftNote ? 'Shift+N' : 'Alt+N'} or right-click adds a note</div>


      <div ref={box} tabIndex={0} className={'grid-scroll' + (selectMode ? ' select-mode' : '')}
        onKeyDown={onKeyDown} onCopy={onCopy} onCut={onCut} onPaste={onPaste}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onClick={onClick} onDoubleClick={onDoubleClick} onContextMenu={onContextMenu}
        onPointerOver={onPointerOver} onPointerLeave={onPointerLeave} onScroll={onScroll}>
        <table className="grid">
          <thead>
            <tr>
              <th className="sticky c0">Date</th>
              <th className="sticky c1">Day</th>
              {Array.from({ length: NC }, (_, c) => {
                const f = fieldAt(c)
                return <th key={c} title={f?.name} className={(c < SLOTS ? 'slot-h' : f.type === 'text' ? 'notes-h' : 'fld-h') + (nowR >= 0 && c === nowC ? ' now-h' : '') + (c >= rc.c1 && c <= rc.c2 ? ' hl' : '') + (c === sel.fc ? ' hl-active' : '')}>{f ? f.name : slotLabel(c)}</th>
              })}
            </tr>
          </thead>
          <tbody>
            {dates.map((date, r) => {
              const day = days[date]
              const rowHl = (r >= rc.r1 && r <= rc.r2 ? ' hl' : '') + (r === sel.fr ? ' hl-active' : '')   // this row's date/day headers light up when you're on it
              return (
                <tr key={date} className={(date === nowIso ? 'today' : '') + (startDate && date < startDate ? ' pre' : '')}>
                  <td className={'sticky c0' + rowHl} style={tint(dayColors(date, dayStyle).date)}>{date.slice(5)}</td>
                  <td className={'sticky c1' + rowHl} style={tint(dayColors(date, dayStyle).day)}>{dayName(date).slice(0, 3)}</td>
                  {Array.from({ length: NC }, (_, c) => {
                    const f = fieldAt(c)
                    const v = getCell(day, colKey(c))
                    const isSlot = c < SLOTS
                    const nt = getCell(day, '#' + colKey(c))
                    const shown = f?.type === 'yesno' ? yesNoGlyph(v) : v
                    const cat = isSlot && v ? (lookup[v] || { color: '#555', fg: '#fff' }) : null
                    const inSel = inRect(r, c, rc)
                    const active = r === sel.fr && c === sel.fc
                    const cls = ['cell', isSlot ? '' : f.type === 'text' ? 'notes' : f.type === 'yesno' ? 'fld yn ' + (v === 'y' ? 'yes' : v === 'n' ? 'no' : v === 'm' ? 'neu' : '') + (yesNoOpts(f).flip ? ' flip' : '') : 'fld',
                      inSel && !single ? 'insel' : '', active ? 'active' : '',
                      inSel && r === rc.r1 ? 'st' : '', inSel && r === rc.r2 ? 'sb' : '',
                      inSel && c === rc.c1 ? 'sl' : '', inSel && c === rc.c2 ? 'sr' : '',
                      inRect(r, c, ext) ? 'fillpre' : '',
                      r === nowR && c === nowC ? 'now' : ''].filter(Boolean).join(' ')
                    const editing = edit && active && !isSlot
                    return (
                      <td key={c} data-r={r} data-c={c} className={cls} style={cat ? { background: cat.color, color: cat.fg } : f ? (gradientStyle(f, v) || textFillStyle(f, v, date, nowIso)) : undefined}>
                        {editing
                          ? <><input ref={el => { if (el && document.activeElement !== el) el.focus({ preventScroll: true }) }} className={'cell-input' + (floating ? ' floating' : '')} value={edit.value} inputMode={f?.type === 'number' ? 'decimal' : undefined}
                              onChange={e => setEdit({ value: e.target.value })}
                              onFocus={e => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
                              onBlur={() => endEdit(true, 0, 0)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') { e.preventDefault(); endEdit(true, 1, 0) }
                                else if (e.key === 'Tab') { e.preventDefault(); endEdit(true, 0, e.shiftKey ? -1 : 1) }
                                else if (e.key === 'Escape') { e.preventDefault(); endEdit(false, 0, 0) }
                              }} />{floating && <span className="cell-float-label">{noteTitle({ r, c })}</span>}</>
                          : shown}
                        {nt && <span className="cm-mark" />}
                        {r === nowR && c === nowC && <span className="now-fill" style={{ width: `${nowFrac * 100}%` }} />}
                        {active && isSlot && !dd && (
                          <span className="dd-arrow" onPointerDown={e => { e.stopPropagation(); e.preventDefault(); openDd('') }} onClick={e => e.stopPropagation()}>▾</span>
                        )}
                        {r === rc.r2 && c === rc.c2 && !edit && !dd && <span className="fill-handle" onPointerDown={startFill} />}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <textarea ref={clipBox} className="clip-box" aria-hidden="true" tabIndex={-1} onPaste={onClipPaste} />
      {peek && !note && !dd && getNote(peek.r, peek.c) && <NotePeek rect={peek.rect} text={getNote(peek.r, peek.c)} />}
      {note && <NotePopover title={noteTitle(note)} subtitle={note.c < SLOTS ? (lookup[getVal(note.r, note.c)]?.name || '') : ''}
        initial={getNote(note.r, note.c)} anchor={note.anchor} onSave={saveNote} onClose={() => { setNote(null); focusGrid() }} />}
      {dd && <CategoryDropdown genres={genres} lookup={lookup} initialQuery={dd.q} anchor={dd.anchor}
        onPick={pickCategory} onClose={() => { setDd(null); focusGrid() }}
        numeric={catKb === 'number'} onToggleKeyboard={setCatKb ? () => setCatKb(catKb === 'number' ? 'text' : 'number') : undefined} />}
    </div>
  )
}
