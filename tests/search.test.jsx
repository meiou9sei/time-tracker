import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const mk = (date, o) => w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: Array(48).fill(''), ...o }))
async function session(name, fn) {
  w.localStorage.clear()
  const s20 = Array(48).fill(''); s20[20] = '4.2'
  mk('2026-12-14', { notes: 'Rest day, caught up on laundry' })
  mk('2026-12-02', { notes: 'Started the new project at work', slots: s20, _c: { 20: 'bouldering with Nate, sent the purple problem' } })
  mk('2026-11-20', { notes: 'Climbing with friends, big dinner after' })
  w.localStorage.setItem('tt:index', JSON.stringify(['2026-11-20', '2026-12-02', '2026-12-14']))
  w.localStorage.setItem('tt:reflections', JSON.stringify({ 'y:2025': 'a big year of change', 'm:2026-11': 'November was busy' }))
  w.localStorage.setItem('tt:notes', 'goals:\n- learn to read german novels\n- sleep more')
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  console.log('--', name)
  const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
  const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
  const type = async v => { const i = host.querySelector('.search-box input'); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), 'value').set.call(i, v); await act(async () => { i.dispatchEvent(new w.Event('input', { bubbles: true })) }) }
  const key = async (k, extra = {}, target) => act(async () => { (target || host.querySelector('.search-box input')).dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })) })
  const open = async () => act(async () => { document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })) })
  try { await fn({ host, btn, click, type, key, open }) } catch (e) { ok(name + ' crashed', false, e.stack.split('\n').slice(0, 3).join(' | ')) }
  await act(async () => root.unmount()); host.remove()
}
const titles = host => [...host.querySelectorAll('.sr-title')].map(t => t.textContent.replace(/\d+$/, '').trim())

await session('opening and closing', async ({ host, btn, click, type, key, open }) => {
  ok('no search box until asked', !host.querySelector('.search-box'))
  await open()
  ok('Ctrl+K opens it, with the input focused', !!host.querySelector('.search-box') && document.activeElement === host.querySelector('.search-box input'))
  ok('it explains what it searches', host.textContent.includes('Searches your daily notes'))
  await key('Escape')
  ok('Esc closes it', !host.querySelector('.search-box'))
  await click(host.querySelector('.search-btn'))
  ok('the 🔍 button in the top bar opens it too', !!host.querySelector('.search-box'))
  await act(async () => { host.querySelector('.search-back').dispatchEvent(new w.Event('pointerdown', { bubbles: true })) })
  ok('clicking outside closes it', !host.querySelector('.search-box'))
  await open(); await open()
  ok('Ctrl+K again toggles it closed', !host.querySelector('.search-box'))
})
await session('searching across everything', async ({ host, type }) => {
  await act(async () => { document.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })) })
  await type('german')
  ok('"german": found in the scratchpad and in the category list', titles(host).join() === 'Scratchpad,Categories', titles(host).join())
  await type('laundry')
  ok('"laundry": a daily note, with the word highlighted', titles(host).join() === 'Daily notes' && host.querySelector('.sr-item mark')?.textContent.toLowerCase() === 'laundry')
  await type('bouldering nate')
  ok('two words must both match; cell notes show the slot and its category', titles(host).join() === 'Cell notes' && host.querySelector('.sr-label').textContent.includes('10:00') && host.querySelector('.sr-label').textContent.includes('4.2 Bouldering'), host.querySelector('.sr-label')?.textContent)
  await type('busy')
  ok('reflections are searched', titles(host).join() === 'Reflections' && host.querySelector('.sr-label').textContent === 'November 2026 reflection')
  await type('zzzqqq')
  ok('nothing found says so', host.textContent.includes('Nothing found for “zzzqqq”'))
})
await session('opening each kind of result', async ({ host, btn, type, key, open }) => {
  await open(); await type('laundry'); await key('Enter')
  ok('daily note → the Grid on that day, cursor on the Notes cell', !host.querySelector('.search-box') && /December 2026/.test(host.querySelector('.grid-toolbar h2')?.textContent || '') && host.querySelector('td.cell.active')?.closest('tr').firstChild.textContent === '12-14' && host.querySelector('td.cell.active').dataset.c === '52', host.querySelector('td.cell.active')?.dataset.c)
  await open(); await type('purple problem'); await key('Enter')
  const a = host.querySelector('td.cell.active')
  ok('cell note → the Grid on that slot (10:00 on Dec 2)', a?.closest('tr').firstChild.textContent === '12-02' && a.dataset.c === '20' && a.textContent.includes('4.2'), `${a?.closest('tr').firstChild.textContent} col ${a?.dataset.c}`)
  await open(); await type('big year'); await key('Enter')
  ok('year reflection → the Year view for that year (2025)', host.querySelector('.yearview h2')?.textContent === '2025', host.querySelector('.yearview h2')?.textContent)
  await open(); await type('sleep more'); await key('Enter')
  ok('scratchpad → the Notes tab on the scratchpad', host.querySelector('.notes-page textarea')?.value.includes('sleep more'))
  await open(); await type('sad'); await key('Enter')
  ok('category → Settings on the Categories pane', [...host.querySelectorAll('.subtabs button')].find(b => b.classList.contains('on'))?.textContent === 'Categories' && !!host.querySelector('.genre-card'))
  // keyboard selection
  await open(); await type('with')
  const n = host.querySelectorAll('.sr-item').length
  const hi = () => [...host.querySelectorAll('.sr-item')].findIndex(i => i.classList.contains('hi'))
  const h0 = hi(); await key('ArrowDown'); const h1 = hi(); await key('ArrowDown'); const h2 = hi(); await key('ArrowUp'); const h3 = hi()
  ok('↑ ↓ move the highlight one at a time and stop at the ends', n === 2 && h0 === 0 && h1 === 1 && h2 === 1 && h3 === 0, `n=${n} ${h0},${h1},${h2},${h3}`)
  await key('Escape')
})
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
