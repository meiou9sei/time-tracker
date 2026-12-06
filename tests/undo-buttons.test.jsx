import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
w.localStorage.clear()
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
const count = t => [...host.querySelectorAll('button')].filter(b => b.textContent.trim() === t).length
const click = async t => { const b = [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t); await act(async () => { b.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
await act(async () => { root.render(<App />) })
await click('▦ Grid')
ok('Grid view: exactly one undo and one redo button (top bar)', count('↶') === 1 && count('↷') === 1, `undo=${count('↶')} redo=${count('↷')}`)
ok('…and they live in the header', host.querySelector('header .hist')?.textContent.includes('↶'))
for (const t of ['⚡ Backfill', '▤ Year', '📊 Stats', '⚙ Settings']) { await click(t); ok(`still one undo button on ${t}`, count('↶') === 1) }
w.close(); process.exit(fails ? 1 : 0)
