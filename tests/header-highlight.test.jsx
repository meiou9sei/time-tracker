import { w, errors } from './setup.js'
import { allCss } from './css.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import fs from 'node:fs'
import App from '../src/App.jsx'
const st = document.createElement('style'); st.textContent = allCss(); document.head.appendChild(st)
w.localStorage.clear()
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
await act(async () => { root.render(<App />) })
await click(btn('▦ Grid'))
const box = host.querySelector('.grid-scroll')
const rows = () => [...host.querySelectorAll('tbody tr')]
const ths = () => [...host.querySelectorAll('thead th')]
const cell = (r, c) => rows()[r].querySelector(`td[data-c="${c}"]`)
const ptr = el => act(async () => { const e = new w.Event('pointerdown', { bubbles: true, cancelable: true }); Object.assign(e, { pointerType: 'mouse', button: 0, clientX: 0, clientY: 0, shiftKey: false }); el.dispatchEvent(e) })
const key = (k, extra = {}) => act(async () => { box.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })) })
const hlCols = () => ths().map((t, i) => [i - 2, t.className]).filter(([, c]) => /\bhl\b/.test(c)).map(([i]) => i)    // -2 offset: first two th are Date/Day
const hlRows = () => rows().map((r, i) => [i, r.querySelector('td.c0').className]).filter(([, c]) => /\bhl\b/.test(c)).map(([i]) => i)
const activeCol = () => ths().map((t, i) => [i - 2, t.className]).filter(([, c]) => /hl-active/.test(c)).map(([i]) => i)
const activeRow = () => rows().map((r, i) => [i, r.querySelector('td.c0').className]).filter(([, c]) => /hl-active/.test(c)).map(([i]) => i)

await ptr(cell(4, 20))
ok('single cell: only its column header (time) is highlighted', JSON.stringify(hlCols()) === '[20]', JSON.stringify(hlCols()))
ok('single cell: only its row headers are highlighted (both Date and Day)', JSON.stringify(hlRows()) === '[4]' && /\bhl\b/.test(rows()[4].querySelector('td.c1').className))
ok('the active column/row get the stronger marker', JSON.stringify(activeCol()) === '[20]' && JSON.stringify(activeRow()) === '[4]')
await key('ArrowRight'); await key('ArrowDown')
ok('arrow keys move the highlight with the cell', JSON.stringify(hlCols()) === '[21]' && JSON.stringify(hlRows()) === '[5]', `cols=${hlCols()} rows=${hlRows()}`)
await key('ArrowRight', { shiftKey: true }); await key('ArrowRight', { shiftKey: true }); await key('ArrowDown', { shiftKey: true })
ok('a range lights up every column and row it covers', JSON.stringify(hlCols()) === '[21,22,23]' && JSON.stringify(hlRows()) === '[5,6]', `cols=${hlCols()} rows=${hlRows()}`)
ok('…with the active marker on the range end only', JSON.stringify(activeCol()) === '[23]' && JSON.stringify(activeRow()) === '[6]')
await ptr(cell(0, 49))
ok('works for the day-field columns too (e.g. column 49)', hlCols().join() === '49')
// the CSS exists and is more specific than the base header rules
const css = allCss()
ok('stylesheet has the highlight rules for both themes', /\.grid thead th\.hl::after/.test(css) && /--hl-bg:#7c9cff30/.test(css) && /--hl-bg:#3d5afe1c/.test(css))
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
