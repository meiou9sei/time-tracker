import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const YEST = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return local(d) })()
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: 800 } }]) } disconnect() {} }
const mk = (date, slots) => { const s = Array(48).fill(''); Object.entries(slots).forEach(([i, id]) => (s[i] = id)); w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: s })) }
const stored = i => JSON.parse(w.localStorage.getItem('tt:day:' + YEST) || '{"slots":[]}').slots[i]
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
w.localStorage.clear(); mk(YEST, { 14: '8.1', 15: '8.1', 16: '1.1', 17: '1.1', 18: '3.1', 19: '3.1', 20: '2.1' }); w.localStorage.setItem('tt:index', JSON.stringify([YEST]))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
await act(async () => { [...host.querySelectorAll('button')].find(x => x.textContent.trim() === '⚡ Backfill').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
const runs = () => [...host.querySelectorAll('.ds-c.run')].map(c => c.title.slice(0, 5))
const press = async (key, extra = {}, target = document.body) => { let ev; await act(async () => { ev = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }); target.dispatchEvent(ev) }); return ev }
const type = async s => { for (const ch of s) await press(ch) }
const typedText = () => host.querySelector('.qf-typed b')?.textContent ?? ''

ok('starts at 10:30', JSON.stringify(runs()) === '["10:30"]')
const e = await press('Tab')
ok('Tab (nothing typed) moves the fill point forward one slot, and the browser focus does not jump', JSON.stringify(runs()) === '["11:00"]' && e.defaultPrevented, JSON.stringify(runs()))
await press('Tab', { shiftKey: true }); await press('Tab', { shiftKey: true })
ok('Shift+Tab moves back (twice: 10:00, onto a filled slot)', JSON.stringify(runs()) === '["10:00"]', JSON.stringify(runs()))
await type('8.1'); await press('Tab')
ok('typed 8.1 + Tab fills the current slot (10:00, was 2.1)…', stored(20) === '8.1', `stored=${stored(20)}`)
ok('…and moves on to the next slot (10:30); the typed text is cleared', JSON.stringify(runs()) === '["10:30"]' && typedText() === '', JSON.stringify(runs()))
await type('4.2'); await press('Tab'); await type('1.1'); await press('Tab'); await type('3.1'); await press('Tab')
ok('typing + Tab again and again fills slot after slot (10:30, 11:00, 11:30)', stored(21) === '4.2' && stored(22) === '1.1' && stored(23) === '3.1', [21, 22, 23].map(stored).join(' '))
ok('…ending on 12:00', JSON.stringify(runs()) === '["12:00"]', JSON.stringify(runs()))
await type('2.2'); await press('Tab', { shiftKey: true })
ok('typed 2.2 + Shift+Tab fills the current slot (12:00)…', stored(24) === '2.2', `stored=${stored(24)}`)
ok('…then goes back to the slot before it (11:30)', JSON.stringify(runs()) === '["11:30"]', JSON.stringify(runs()))
await type('9.9'); const before = JSON.stringify(runs()); await press('Tab')
ok('an unknown number + Tab fills nothing, does not move, and keeps what you typed', stored(23) === '3.1' && JSON.stringify(runs()) === before && typedText() === '9.9')
await press('Escape')
const input = document.createElement('input'); document.body.appendChild(input)
const ei = await press('Tab', {}, input)
ok('Tab inside a text box is left alone (normal focus movement)', ei.defaultPrevented === false && JSON.stringify(runs()) === before)
input.remove()
await press('Enter')                                             // Enter with nothing typed does nothing
await press('ArrowRight')
ok('arrow keys still work alongside Tab', JSON.stringify(runs()) === '["12:00"]', JSON.stringify(runs()))
await act(async () => { host.querySelector('.day-strip') })
const hint = host.querySelector('.qf-keys').textContent
ok('the hint line mentions Tab', /Tab/.test(hint), hint)
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
