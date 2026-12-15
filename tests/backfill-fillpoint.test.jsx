import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
const local = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = n => { const d = new Date(); d.setDate(d.getDate() - n); return local(d) }
const YEST = day(1), D2 = day(2), TODAY = day(0)
globalThis.ResizeObserver = w.ResizeObserver = class { constructor(cb) { this.cb = cb } observe() { this.cb([{ contentRect: { width: globalThis.__rw || 800 } }]) } disconnect() {} }
const mk = (date, slots) => { const s = Array(48).fill(''); Object.entries(slots).forEach(([i, id]) => (s[i] = id)); w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: s })) }
const stored = (date, i) => JSON.parse(w.localStorage.getItem('tt:day:' + date) || '{"slots":[]}').slots[i]
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, x); if (!c) fails++ }
async function session(name, width, fn) {
  w.localStorage.clear(); globalThis.__rw = width
  mk(YEST, { 14: '8.1', 15: '8.1', 16: '1.1', 17: '1.1', 18: '3.1', 19: '3.1', 20: '2.1' }); w.localStorage.setItem('tt:index', JSON.stringify([YEST]))
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
  const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
  const cells = () => [...host.querySelectorAll('.ds-c')]
  const runs = () => cells().map((c, i) => [c, i]).filter(([c]) => c.classList.contains('run')).map(([c]) => c.title.slice(0, 5))
  const title = () => host.querySelector('.ds-title').textContent
  const nav = (which) => host.querySelector(`.ds-nav[aria-label^="Move the fill point ${which}"]`)
  const pick = async id => { await click([...host.querySelectorAll('.genre-chip.num')].find(b => b.textContent.trim() === id[0])); await click([...host.querySelectorAll('.cat-btn')].find(b => b.textContent.startsWith(id))) }
  await click(btn('⚡ Backfill'))
  console.log('--', name)
  try { await fn({ host, btn, click, cells, runs, title, nav, pick }) } catch (e) { ok(name + ' crashed', false, e.stack.split('\n').slice(0, 3).join(' | ')) }
  await act(async () => root.unmount()); host.remove()
}

await session('WIDE: moving the fill point', 800, async ({ host, btn, click, cells, runs, title, nav, pick }) => {
  ok('starts at the first unfilled slot (10:30), arrows present, no "next unfilled" button yet', JSON.stringify(runs()) === '["10:30"]' && !!nav('back') && !!nav('forward') && !btn('⤓ next unfilled'))
  await click(nav('back'))
  ok('‹ steps back onto a FILLED slot (10:00, shows 2.1) and outlines it', JSON.stringify(runs()) === '["10:00"]' && cells()[20].textContent === '2.1', JSON.stringify(runs()))
  ok('"next unfilled" shortcut appears once you move it yourself', !!btn('⤓ next unfilled'))
  await pick('8.1')
  ok('picking a category OVERWRITES that filled slot', stored(YEST, 20) === '8.1', `stored=${stored(YEST, 20)}`)
  ok('…and the fill point steps on to 10:30', JSON.stringify(runs()) === '["10:30"]', JSON.stringify(runs()))
  await click(btn('↻ same as before (8.1)'))
  ok('"same as before" copies the slot just before the fill point (10:00 is now 8.1)', stored(YEST, 21) === '8.1')
  await click(nav('back')); await click(nav('back')); await click(nav('back'))
  ok('after "same as before" the fill point is at 11:00; three ‹ presses go back three slots to 09:30', JSON.stringify(runs()) === '["09:30"]', JSON.stringify(runs()))
  await click(nav('forward'))
  ok('› goes forward one slot (10:00)', JSON.stringify(runs()) === '["10:00"]', JSON.stringify(runs()))
  await click(cells()[14])
  ok('tapping any filled cell (07:00) jumps there', JSON.stringify(runs()) === '["07:00"]')
  await click(btn('×3'))
  ok('×3 from a filled slot outlines three slots', JSON.stringify(runs()) === '["07:00","07:30","08:00"]', JSON.stringify(runs()))
  await pick('4.2')
  ok('×3 overwrites all three filled slots', [14, 15, 16].every(i => stored(YEST, i) === '4.2'), [14, 15, 16].map(i => stored(YEST, i)).join(','))
  ok('…and steps on by three', JSON.stringify(runs()) === '["08:30","09:00","09:30"]', JSON.stringify(runs()))
  await click(btn('×1'))
  await click(btn('⤓ next unfilled'))
  ok('"next unfilled" jumps back to the first gap (11:00) and the button goes away', JSON.stringify(runs()) === '["11:00"]' && !btn('⤓ next unfilled'), JSON.stringify(runs()))
})

await session('WIDE: crossing midnight and the ends', 800, async ({ host, btn, click, cells, runs, title, nav }) => {
  await click(cells()[0])
  ok('fill point at 00:00 yesterday', JSON.stringify(runs()) === '["00:00"]')
  const before = title()
  await click(nav('back'))
  ok('‹ from 00:00 rolls into the PREVIOUS day at 23:30 (title changes)', JSON.stringify(runs()) === '["23:30"]' && title() !== before, `${before.slice(0, 14)} → ${title().slice(0, 14)}`)
  await click(nav('forward'))
  ok('› from there rolls forward into the next day at 00:00', JSON.stringify(runs()) === '["00:00"]' && title().slice(0, 14) === before.slice(0, 14))
  // the very end of the timeline: today's last completed slot (13:30 at the fixed 14:10 clock)
  await click(btn('⤓ next unfilled'))
  const chips = [...host.querySelectorAll('.pend')]
  host.querySelector('details.pending-wrap').open = true
  await click(chips[chips.length - 1])
  ok('jumping to the last completed slot of today (13:30)', JSON.stringify(runs()) === '["13:30"]' && title().includes('today'), JSON.stringify(runs()))
  ok('› is NOT disabled at the last finished slot: it moves on to right now (14:00, the half-hour in progress)', nav('forward').disabled === false)
  await click(nav('forward'))
  ok('…the fill point is on 14:00', JSON.stringify(runs()) === '["14:00"]', JSON.stringify(runs()))
  for (let i = 0; i < 19; i++) await click(nav('forward'))
  ok('› keeps going through the rest of today and stops at 23:30, where it is disabled (tomorrow stays locked); ‹ still works', JSON.stringify(runs()) === '["23:30"]' && nav('forward').disabled === true && nav('back').disabled === false, JSON.stringify(runs()))
})

await session('PHONE: arrows and window follow the fill point', 360, async ({ host, click, cells, runs, nav }) => {
  await click(nav('back')); await click(nav('back'))
  ok('phone: window recentres around the new fill point (13 cells, 09:30 outlined)', cells().length === 13 && JSON.stringify(runs()) === '["09:30"]', `cells=${cells().length} run=${runs()}`)
})
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
