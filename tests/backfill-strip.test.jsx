import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return local(d) }
const YEST = day(1), TODAY = day(0)
globalThis.__rw = 800
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: globalThis.__rw } }]) } disconnect() {} }
const mk = (date, slots) => { const s = Array(48).fill(''); Object.entries(slots).forEach(([i, id]) => (s[i] = id)); w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: s })) }
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
async function session(name, setup, width, fn) {
  w.localStorage.clear(); setup(); globalThis.__rw = width
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
  const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
  await click(btn('⚡ Backfill'))
  console.log('--', name)
  try { await fn({ host, btn, click, cells: () => [...host.querySelectorAll('.ds-c')], runs: () => [...host.querySelectorAll('.ds-c')].map((c, i) => [c, i]).filter(([c]) => c.classList.contains('run')).map(([, i]) => i) }) } catch (e) { ok(name + ' crashed', false, e.message) }
  await act(async () => root.unmount()); host.remove()
}
const seed = () => { mk(YEST, { 14: '8.1', 15: '8.1', 16: '1.1', 17: '1.1', 18: '3.1', 19: '3.1', 20: '2.1' }); w.localStorage.setItem('tt:index', JSON.stringify([YEST])) }

await session('WIDE screen: the whole day', seed, 800, async ({ host, btn, click, cells, runs }) => {
  const title = host.querySelector('.ds-title').textContent
  ok('shows the day being filled (yesterday), not today', title.includes(new Date(YEST + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' })) && !title.includes('today'), title.slice(0, 30))
  ok('whole day: 48 cells in 2 rows (midnight–noon, noon–midnight)', cells().length === 48 && host.querySelectorAll('.ds-row').length === 2)
  ok('logged slots before the fill point are visible with their category', cells()[14].textContent === '8.1' && cells()[18].textContent === '3.1' && cells()[20].textContent === '2.1')
  ok('the slot about to be filled (10:30) is outlined', JSON.stringify(runs()) === '[21]' && cells()[21].title.startsWith('10:30'), JSON.stringify(runs()))
  ok('unfilled slots after it are dashed (27 of them: 21–47)', host.querySelectorAll('.ds-c.pend').length === 27)
  await click(btn('8')); await click([...host.querySelectorAll('.cat-btn')].find(b => b.textContent.startsWith('8.1')))
  ok('after picking 8.1: that cell is filled and the outline moves on', cells()[21].textContent === '8.1' && JSON.stringify(runs()) === '[22]', JSON.stringify(runs()))
  await click(btn('×3'))
  ok('×3 outlines three slots', JSON.stringify(runs()) === '[22,23,24]', JSON.stringify(runs()))
  await click(cells()[30])
  ok('tapping a dashed cell moves the fill point there', JSON.stringify(runs()) === '[30,31,32]', JSON.stringify(runs()))
  await click(cells()[3])
  ok('tapping an already-filled cell now moves the fill point there too (so it can be fixed)', JSON.stringify(runs()) === '[3,4,5]', JSON.stringify(runs()))
})

await session('PHONE width: a window around the fill point', seed, 360, async ({ host, cells, runs }) => {
  const n = cells().length
  ok('about 3 hours either side: 13 cells for one slot (not 48)', n === 13, `cells=${n}`)
  ok('window covers 8:00–11:30-ish around 10:30, so the logged slot before is in view', cells().some(c => c.title.startsWith('10:00') && c.textContent === '2.1') && cells().some(c => c.title.startsWith('07:30')), cells().map(c => c.title.slice(0, 5)).join(' '))
  ok('one row only', host.querySelectorAll('.ds-row').length === 1 && runs().length === 1)
})

await session('PHONE width, ×6 fill: window grows with the run', seed, 360, async ({ host, btn, click, cells, runs }) => {
  await click(btn('×6'))
  ok('6 slots outlined with 6 slots of context either side (18 cells)', runs().length === 6 && cells().length === 18, `run=${runs().length} cells=${cells().length}`)
})

// fixed clock: today at 14:10 (slot 28), so the caught-up state is deterministic whatever time the test runs
const RealDate = Date
const FIXED = new RealDate(); FIXED.setHours(14, 10, 0, 0)
const fakeClock = on => { globalThis.Date = on ? class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(FIXED.getTime()) } static now() { return FIXED.getTime() } } : RealDate }
for (const width of [800, 360]) {
  fakeClock(true)
  await session(`ALL CAUGHT UP at 14:10, ${width}px wide: today around now`, () => { mk(TODAY, { 27: '8.1' }); w.localStorage.setItem('tt:index', JSON.stringify([TODAY])) }, width, async ({ host, cells }) => {
    ok('all caught up message shown', host.textContent.includes('all caught up'))
    ok('strip shows today', host.querySelector('.ds-title').textContent.includes('today'))
    ok('exactly one cell marks the current time, and it is 14:00', host.querySelectorAll('.ds-c.nowc').length === 1 && host.querySelector('.ds-c.nowc').title.startsWith('14:00'))
    ok('nothing is dashed (nothing unfilled), and the fill point rests on right now (14:00)', host.querySelectorAll('.ds-c.pend').length === 0 && host.querySelectorAll('.ds-c.run').length === 1 && host.querySelector('.ds-c.run').title.startsWith('14:00'), host.querySelector('.ds-c.run')?.title)
    ok(width >= 700 ? 'whole day shown (48 cells)' : 'phone: a window around now (13 cells)', cells().length === (width >= 700 ? 48 : 13), `cells=${cells().length}`)
  })
  fakeClock(false)
}
await session('NO DATA at all: renders (no crash)', () => {}, 360, async ({ host, cells }) => {
  ok('strip renders with a window of cells', cells().length >= 13, `cells=${cells().length}`)
})
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
