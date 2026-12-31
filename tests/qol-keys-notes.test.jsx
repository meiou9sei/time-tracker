import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
import { normalizeValue } from '../src/utils/cells.js'
import { outOfView } from '../src/utils/view.js'
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: 800 } }]) } disconnect() {} }
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const TODAY = local(new Date())
const stored = () => JSON.parse(w.localStorage.getItem('tt:day:' + TODAY) || '{}')

// ---- pure helpers
const yn = { id: 'g', type: 'yesno' }
ok('x = no, o = yes, - = neutral when pasted or typed', normalizeValue(yn, 'x') === 'n' && normalizeValue(yn, 'o') === 'y' && normalizeValue(yn, '-') === 'm' && normalizeValue(yn, 'X') === 'n' && normalizeValue(yn, 'O') === 'y')
const R = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b })
ok('outOfView: a cell inside the box is in view; scrolled far right / under the sticky date columns / below the box is out', !outOfView(R(300, 100, 360, 124), R(0, 50, 800, 500), 900, 1000) && outOfView(R(1200, 100, 1260, 124), R(0, 50, 800, 500), 900, 1000) && outOfView(R(20, 100, 60, 124), R(0, 50, 800, 500), 900, 1000) && outOfView(R(300, 700, 360, 724), R(0, 50, 800, 500), 900, 1000))

w.localStorage.clear()
w.localStorage.setItem('tt:fields', JSON.stringify([
  { id: 'gym', name: 'Gym', type: 'yesno' }, { id: 'nn', name: 'No neutral', type: 'yesno', neutral: false },
  { id: 'wt', name: 'Weight', type: 'number' }, { id: 'notes', name: 'Notes', type: 'text' },
]))
{ const sl = Array(48).fill(''); for (let i = 0; i < 28; i++) sl[i] = '8.1'; w.localStorage.setItem('tt:day:' + TODAY, JSON.stringify({ slots: sl })); w.localStorage.setItem('tt:index', JSON.stringify([TODAY])) }   // everything up to 14:00 is filled
let answer = false, asked = 0
globalThis.confirm = w.confirm = () => { asked++; return answer }
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
const type = async (el, v) => act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, v); el.dispatchEvent(new w.Event('input', { bubbles: true })) })
await click(btn('▦ Grid'))
const box = host.querySelector('.grid-scroll')
const todayRow = () => [...host.querySelectorAll('tbody tr')].find(r => r.classList.contains('today'))
const td = c => todayRow().querySelector(`td[data-c="${c}"]`)
const ptr = el => act(async () => { const e = new w.Event('pointerdown', { bubbles: true, cancelable: true }); Object.assign(e, { pointerType: 'mouse', button: 0, clientX: 0, clientY: 0, shiftKey: false }); el.dispatchEvent(e) })
const key = (k, extra = {}, target = box) => act(async () => { target.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })) })

// ---- 1. yes/no keys
const GYM = 48, NN = 49, WT = 50
await ptr(td(GYM)); await key('o')
ok('o sets yes', stored().gym === 'y', stored().gym)
await ptr(td(GYM)); await key('x'); ok('x sets no', stored().gym === 'n')
await ptr(td(GYM)); await key('-'); ok('- sets neutral (purple)', stored().gym === 'm')
await ptr(td(GYM)); await key('y'); ok('y still sets yes', stored().gym === 'y')
await ptr(td(NN)); await key('-'); ok('- does nothing on a field with the neutral option turned off', !stored().nn)
await ptr(td(NN)); await key('x'); ok('…but x still sets no there', stored().nn === 'n')

// ---- 3. the editor floats when its cell is scrolled out of sight
const setRects = (cell, bx) => { td(WT).getBoundingClientRect = () => cell; box.getBoundingClientRect = () => bx }
setRects(R(300, 100, 360, 124), R(0, 50, 800, 500))
await ptr(td(WT)); await key('7')
ok('typing in a visible number cell edits in the cell (not floating)', !!host.querySelector('.cell-input') && !host.querySelector('.cell-input.floating'))
setRects(R(1500, 100, 1560, 124), R(0, 50, 800, 500))
await act(async () => { box.dispatchEvent(new w.Event('scroll')) })
ok('scroll away while typing: the editor floats on screen (with a label) instead of snapping back', !!host.querySelector('.cell-input.floating') && !!host.querySelector('.cell-float-label'), host.querySelector('.cell-input')?.className)
ok('…and keeps what was typed', host.querySelector('.cell-input').value === '7')
setRects(R(300, 100, 360, 124), R(0, 50, 800, 500))
await act(async () => { box.dispatchEvent(new w.Event('scroll')) })
ok('scrolling back puts the editor back in its cell', !host.querySelector('.cell-input.floating'))
await key('Escape', {}, host.querySelector('.cell-input'))

// ---- 2. leaving a note with unsaved text asks first
await ptr(td(5)); await key('N', { shiftKey: true, code: 'KeyN' })
const backdrop = () => host.querySelector('.dd-back')
const down = el => act(async () => el.dispatchEvent(new w.Event('pointerdown', { bubbles: true })))
const savedNote = () => stored()._c?.['5']
asked = 0
ok('Shift+N opened the note editor', !!host.querySelector('.note-pop'))
await down(backdrop())
ok('clicking away from an untouched note just closes it (no question)', !host.querySelector('.note-pop') && asked === 0)
await ptr(td(5)); await key('N', { shiftKey: true, code: 'KeyN' })
await type(host.querySelector('.note-pop textarea'), 'ran a bit late')
answer = false; await down(backdrop())
ok('clicking away with typed text asks; Cancel discards it', asked === 1 && !host.querySelector('.note-pop') && !savedNote(), savedNote())
await ptr(td(5)); await key('N', { shiftKey: true, code: 'KeyN' })
await type(host.querySelector('.note-pop textarea'), 'ran a bit late')
answer = true; await down(backdrop())
ok('…and OK saves it', asked === 2 && !host.querySelector('.note-pop') && savedNote() === 'ran a bit late', savedNote())
await ptr(td(5)); await key('N', { shiftKey: true, code: 'KeyN' })
asked = 0; await down(backdrop())
ok('reopening and clicking away without changing it does not ask again', asked === 0)

// ---- 4. notes from Backfill
await click(btn('⚡ Backfill'))
const nb = host.querySelector('.blitz .note-btn')
ok('Backfill has a Note button for the slot at the fill point', !!nb && /Note/.test(nb.textContent) && /14:00/.test(nb.textContent), nb?.textContent)
await click(nb)
ok('it opens the note editor', !!host.querySelector('.blitz .note-pop'))
await type(host.querySelector('.note-pop textarea'), 'from backfill')
await click([...host.querySelectorAll('.note-pop button')].find(b => b.textContent === 'Save'))
ok('saving puts the note on that slot (same as a cell note in the Grid)', stored()._c?.['28'] === 'from backfill', JSON.stringify(stored()._c))
ok('…and the button now says Edit note and previews it', /Edit note/.test(host.querySelector('.blitz .note-btn').textContent) && /from backfill/.test(host.querySelector('.blitz .note-btn').textContent))
await click(host.querySelector('.blitz .note-btn'))
await type(host.querySelector('.note-pop textarea'), 'changed')
answer = false; asked = 0; await down(host.querySelector('.blitz .dd-back'))
ok('clicking away from a changed Backfill note asks too (Cancel keeps the old note)', asked === 1 && stored()._c['28'] === 'from backfill')
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
