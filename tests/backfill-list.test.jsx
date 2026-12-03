import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: 360 } }]) } disconnect() {} }
w.localStorage.clear()                       // no data at all -> a whole week to backfill (the situation in the screenshot)
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
const host = document.createElement('div'); document.body.appendChild(host)
const root = createRoot(host)
await act(async () => { root.render(<App />) })
const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
const click = async el => { await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
await click(btn('⚡ Backfill'))
const blitz = host.querySelector('.blitz')
const order = [...blitz.children].map(c => c.className.split(' ')[0] || c.tagName.toLowerCase())
console.log('   order on screen:', order.join(' → '))
const idx = c => order.indexOf(c)
ok('many slots are pending (like the screenshot)', /\b\d{3} unfilled|All \d{3} unfilled/.test(blitz.textContent) || /All \d+ unfilled slots/.test(blitz.textContent), (blitz.textContent.match(/All \d+ unfilled slots/) || [''])[0])
ok('category picker comes right after the strip and the buttons (before the long list)', idx('picker') > -1 && idx('picker') < idx('pending-wrap'), `picker=${idx('picker')} list=${idx('pending-wrap')}`)
ok('the long list is collapsed by default', blitz.querySelector('details.pending-wrap') && !blitz.querySelector('details.pending-wrap').open)
// functionality unchanged: open it, tap a slot, fill
blitz.querySelector('details.pending-wrap').open = true
const chips = [...blitz.querySelectorAll('.pend')]
await click(chips[5])
ok('opening the list and tapping a slot still moves the fill point', chips[5].classList.contains('run'))
await click([...blitz.querySelectorAll('.genre-chip.num')].find(b => b.textContent.trim() === '8'))
await click([...blitz.querySelectorAll('.cat-btn')].find(b => b.textContent.startsWith('8.1')))
const filled = Object.keys(w.localStorage).filter(k => k.startsWith('tt:day:')).flatMap(k => JSON.parse(w.localStorage.getItem(k)).slots).filter(x => x === '8.1').length
ok('picking 8.1 fills exactly one slot at the chosen fill point', filled === 1, `slots with 8.1: ${filled}`)
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
