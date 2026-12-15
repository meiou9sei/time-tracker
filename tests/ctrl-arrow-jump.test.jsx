import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { jumpTarget } from '../src/utils/jump.js'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }

// ---- the rule, on a plain row: . = empty, X = filled
const row = s => (r, c) => s[c] === 'X'
const go = (s, from, dc) => jumpTarget(row(s), 0, from, 0, dc, 1, s.length)[1]
ok('inside a run of filled cells: go to the last one', go('..XXXX..X', 2, 1) === 5)
ok('on the last filled cell of a run: go to the next filled cell past the gap', go('..XXXX..X', 5, 1) === 8)
ok('on an empty cell: go to the next filled cell', go('..XXXX..X', 0, 1) === 2)
ok('nothing further that way: go to the very edge', go('..XXXX..X', 8, 1) === 8 && go('XX....', 1, 1) === 5)
ok('going left works the same way (to the start of the run, then to the previous run)', go('XX..XXXX', 7, -1) === 4 && go('XX..XXXX', 4, -1) === 1 && go('XX..XXXX', 1, -1) === 0)
ok('on a filled cell whose neighbor is empty: skip the gap to the next filled cell', go('X..X', 0, 1) === 3)
ok('already at the edge: stay', go('XXX', 2, 1) === 2 && go('XXX', 0, -1) === 0)
// columns (up/down) use the same rule
const col = s => (r, c) => s[r] === 'X'
ok('works up and down too', jumpTarget(col('.XX..X'), 1, 0, 1, 0, 6, 1)[0] === 2 && jumpTarget(col('.XX..X'), 2, 0, 1, 0, 6, 1)[0] === 5 && jumpTarget(col('.XX..X'), 5, 0, -1, 0, 6, 1)[0] === 2)

// ---- in the Grid
w.localStorage.clear()
const mkDay = (date, slots) => { const s = Array(48).fill(''); slots.forEach(i => (s[i] = '8.1')); w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: s })); const ix = JSON.parse(w.localStorage.getItem('tt:index') || '[]'); ix.push(date); w.localStorage.setItem('tt:index', JSON.stringify(ix)) }
mkDay('2026-12-03', [4, 5, 6, 7, 20])            // 02:00–04:00 filled, then a gap, then 10:00
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
await act(async () => { [...host.querySelectorAll('button')].find(x => x.textContent.trim() === '▦ Grid').dispatchEvent(new w.MouseEvent('click', { bubbles: true })) })
const box = host.querySelector('.grid-scroll')
const rowIdx = [...host.querySelectorAll('tbody tr')].findIndex(tr => /3/.test(tr.querySelector('td')?.textContent || '') && tr.querySelector('td[data-c="4"]')?.textContent.includes('8.1'))
const cell = (r, c) => host.querySelectorAll('tbody tr')[r].querySelector(`td[data-c="${c}"]`)
const ptr = el => act(async () => { const e = new w.Event('pointerdown', { bubbles: true, cancelable: true }); Object.assign(e, { pointerType: 'mouse', button: 0, shiftKey: false }); el.dispatchEvent(e) })
const key = (k, extra = {}) => act(async () => { box.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })) })
const at = () => { const a = host.querySelector('td.active'); return a ? +a.dataset.c : null }
ok('found the Dec 3 row with the filled slots', rowIdx >= 0, rowIdx)
await ptr(cell(rowIdx, 0))
await key('ArrowRight', { ctrlKey: true }); ok('Ctrl+→ from an empty cell lands on the first filled slot (4)', at() === 4, at())
await key('ArrowRight', { ctrlKey: true }); ok('Ctrl+→ again goes to the end of that run (7)', at() === 7, at())
await key('ArrowRight', { ctrlKey: true }); ok('…then to the next filled slot after the gap (20)', at() === 20, at())
await key('ArrowRight', { ctrlKey: true }); ok('…then to the end of the time slots and fields (nothing else is filled)', at() > 47, at())
await key('ArrowLeft', { metaKey: true }); ok('⌘+← (Mac) works the same way, back to slot 20', at() === 20, at())
await key('ArrowLeft', { ctrlKey: true, shiftKey: true })
ok('Ctrl+Shift+← extends the selection to the previous run (7) while the anchor stays', host.querySelectorAll('td.insel, td.active').length >= 2 && at() === 7, at())
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
await act(async () => root.unmount()); w.close(); process.exit(fails ? 1 : 0)
