import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: 800 } }]) } disconnect() {} }
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const TODAY = local(new Date())                                     // the test clock is fixed at 14:10 (slot 28 = 14:00 is in progress)
const stored = (date, i) => JSON.parse(w.localStorage.getItem('tt:day:' + date) || '{"slots":[]}').slots[i]
w.localStorage.clear()
const s = Array(48).fill(''); for (let i = 20; i < 28; i++) s[i] = '8.1'          // 10:00–14:00 filled, up to now
w.localStorage.setItem('tt:day:' + TODAY, JSON.stringify({ slots: s })); w.localStorage.setItem('tt:index', JSON.stringify([TODAY]))
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
await click(btn('⚡ Backfill'))
const runs = () => [...host.querySelectorAll('.ds-c.run')].map(c => c.title.slice(0, 5))
const pick = id => [...host.querySelectorAll('.cat-pick button, .picker button, button')].find(b => b.textContent.trim().startsWith(id + ' ') || b.textContent.trim() === id)
const press = async k => act(async () => { document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) })

ok('caught up through 14:00: nothing is "unfilled" (the slot in progress does not count)', /^0\b/.test(host.querySelector('.blitz-head b').textContent) && /all caught up/.test(host.textContent))
ok('…but the fill point is on 14:00, the half-hour you are in', JSON.stringify(runs()) === '["14:00"]', JSON.stringify(runs()))
await press('4'); await press('2'); await press('Enter')
ok('typing 42 + Enter fills the current half-hour with 4.2', stored(TODAY, 28) === '4.2', stored(TODAY, 28))
ok('…and the fill point moves on to the next one (14:30), still nothing "unfilled"', JSON.stringify(runs()) === '["14:30"]' && /^0\b/.test(host.querySelector('.blitz-head b').textContent), JSON.stringify(runs()))
await click(btn('×3'))
await press('6'); await press('.'); await press('1'); await press('Enter')
ok('×3 fills three future slots at once (14:30, 15:00, 15:30) with 6.1', [29, 30, 31].every(i => stored(TODAY, i) === '6.1') && !stored(TODAY, 32), [29, 30, 31, 32].map(i => stored(TODAY, i)).join())
ok('…and the fill point rests on 16:00', JSON.stringify(runs()) === '["16:00","16:30","17:00"]', JSON.stringify(runs()))
const cell = [...host.querySelectorAll('.ds-c')].find(c => c.title.startsWith('23:30'))
await click(cell)
ok('any later slot today can be tapped to start there', JSON.stringify(runs().slice(0, 1)) === '["23:30"]', JSON.stringify(runs()))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
