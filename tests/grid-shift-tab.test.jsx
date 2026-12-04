import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
w.localStorage.clear()
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
await act(async () => { [...host.querySelectorAll('button')].find(x => x.textContent.trim() === '▦ Grid').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
const box = host.querySelector('.grid-scroll')
const cell = (r, c) => host.querySelectorAll('tbody tr')[r].querySelector(`td[data-c="${c}"]`)
const ptr = el => act(async () => { const e = new w.Event('pointerdown', { bubbles: true, cancelable: true }); Object.assign(e, { pointerType: 'mouse', button: 0, shiftKey: false }); el.dispatchEvent(e) })
const key = (k, extra = {}, target = box) => act(async () => { target.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })) })
const where = () => { const a = host.querySelector('td.active'); return a ? a.dataset.c : null }

await ptr(cell(3, 12))
await key('8')
await key('Tab', {}, host.querySelector('.dd input'))
ok('typing a number then Tab fills the cell and moves right (as before)', where() === '13' && !host.querySelector('.dd'), where())
await key('8')
await key('Tab', { shiftKey: true }, host.querySelector('.dd input'))
ok('typing a number then Shift+Tab fills the cell and moves LEFT', where() === '12' && !host.querySelector('.dd'), where())
ok('…and the category was still saved in the cell that was being typed in', cell(3, 13).textContent.includes('8'), cell(3, 13).textContent)
await key('8'); await key('Enter', {}, host.querySelector('.dd input'))
ok('Enter still moves right', where() === '13', where())
await ptr(cell(3, 0)); await key('8'); await key('Tab', { shiftKey: true }, host.querySelector('.dd input'))
ok('Shift+Tab on the first column stays put instead of crashing', where() === '0', where())
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
