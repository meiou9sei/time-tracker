import { w, errors } from './setup.js'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import App from '../src/App.jsx'
let fails = 0
const ok = (n, c, x = '') => { console.log(c ? 'OK  ' : 'FAIL', n, c ? '' : x); if (!c) fails++ }
const mk = (date, slots) => { const s = Array(48).fill(''); Object.entries(slots).forEach(([i, id]) => (s[i] = id)); w.localStorage.setItem('tt:day:' + date, JSON.stringify({ slots: s, happiness: '6' })); const ix = JSON.parse(w.localStorage.getItem('tt:index') || '[]'); ix.push(date); w.localStorage.setItem('tt:index', JSON.stringify(ix)) }
async function session(name, seed, fn) {
  w.localStorage.clear(); seed()
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(<App />) })
  const btn = t => [...host.querySelectorAll('button')].find(x => x.textContent.trim() === t)
  const click = async el => { if (!el) throw new Error('missing element'); await act(async () => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }) }
  const setDate = async (label, v) => { const i = host.querySelector(`input[aria-label="${label}"]`); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), 'value').set.call(i, v); await act(async () => { i.dispatchEvent(new w.Event('input', { bubbles: true })) }) }
  console.log('--', name)
  await click(btn('📊 Stats'))
  try { await fn({ host, btn, click, setDate, tracked: () => host.querySelector('.kpi strong').textContent, title: () => host.querySelector('.card h3')?.textContent, label: l => host.querySelector(`input[aria-label="${l}"]`)?.value }) } catch (e) { ok(name + ' crashed', false, e.stack.split('\n').slice(0, 3).join(' | ')) }
  await act(async () => root.unmount()); host.remove()
}
const seed = () => { for (let d = 8; d <= 15; d++) mk(`2026-12-${String(d).padStart(2, '0')}`, d === 14 ? Object.fromEntries(Array.from({ length: 10 }, (_, i) => [20 + i, '4.2'])) : { 0: '8.1', 1: '8.1', 2: '8.1', 3: '8.1', 4: '8.1', 5: '8.1' }) }

await session('Day', seed, async ({ host, btn, click, setDate, tracked, title, label }) => {
  ok('the range buttons now include Day and Custom', !!btn('Day') && !!btn('Custom'))
  await click(btn('Day'))
  ok('Day starts on today (15 Dec) with a date box and a weekday', label('Day') === '2026-12-15' && /Tue/.test(host.querySelector('.stepper').textContent), label('Day'))
  ok("…and shows just that day's time (3h)", tracked() === '3h', tracked())
  ok('the chart is by hour of the day, not "per day"', title() === 'Time logged in each hour of the day' && host.querySelectorAll('.chart-wrap svg path').length > 0, title())
  await click(host.querySelector('[aria-label="Previous day"]'))
  ok('‹ steps to the day before and its numbers (Mon 14th: 5h)', label('Day') === '2026-12-14' && tracked() === '5h', `${label('Day')} ${tracked()}`)
  await click(host.querySelector('[aria-label="Next day"]'))
  ok('› steps forward again', label('Day') === '2026-12-15' && tracked() === '3h')
  await setDate('Day', '2026-12-09')
  ok('picking any date in the box jumps there', label('Day') === '2026-12-09' && tracked() === '3h')
  await setDate('Day', '2026-12-01')
  ok('a day with nothing logged says so', /No time logged in this period/.test(host.textContent))
  await setDate('Day', '2026-12-14')
  for (const v of ['Recap', 'When', 'Table', 'Charts']) { await click(btn(v)); ok(`Day → ${v} shows without trouble`, !host.querySelector('.crash') && host.querySelector('.stats')?.textContent.length > 50) }
  await click(btn('Recap'))
  ok('Recap for a day compares with the day before', /vs previous day/.test(host.textContent), host.querySelector('.recap h3')?.textContent)
})

await session('Custom', seed, async ({ host, btn, click, setDate, tracked, title, label }) => {
  await click(btn('Week'))                                             // Mon 14 – Sun 20 Dec
  await click(btn('Custom'))
  ok('Custom starts from the range you were looking at', label('From date') === '2026-12-14' && label('To date') === '2026-12-20', `${label('From date')}..${label('To date')}`)
  await setDate('From date', '2026-12-10')
  ok('changing the start changes the totals (10–20 Dec: five 3h days + one 5h day)', tracked() === '20h' && label('To date') === '2026-12-20', tracked())
  await setDate('To date', '2026-12-12')
  ok('changing the end too (10–12 Dec = 9h)', tracked() === '9h')
  await setDate('From date', '2026-12-13')
  ok('a start after the end drags the end along (so the range is never backwards)', label('From date') === '2026-12-13' && label('To date') === '2026-12-13', `${label('From date')}..${label('To date')}`)
  await setDate('To date', '2026-12-09')
  ok('…and an end before the start drags the start back', label('To date') === '2026-12-09' && label('From date') === '2026-12-09')
  await click(btn('last 7 days'))
  ok('"last 7 days" ends today (15 Dec) and starts 6 days earlier', label('From date') === '2026-12-09' && label('To date') === '2026-12-15' && tracked() === '23h', `${label('From date')}..${label('To date')} ${tracked()}`)
  ok('7 days is charted per day', title() === 'Hours per day')
  await click(btn('last 90 days'))
  ok('"last 90 days" is charted per week', title() === 'Hours per week' && label('From date') === '2026-09-17', `${title()} ${label('From date')}`)
  await click(btn('last 30 days'))
  ok('"last 30 days" is charted per day', title() === 'Hours per day')
  await click(btn('Recap'))
  ok('Recap compares with the same-length period just before', /vs the period just before/.test(host.textContent) && !host.querySelector('.recap textarea'), host.querySelector('.recap h3')?.textContent)
  await click(btn('When')); ok('When works on a custom range', !host.querySelector('.crash') && !!host.querySelector('.patterns'))
  await click(btn('Table')); ok('Table works on a custom range', !host.querySelector('.crash') && !!host.querySelector('.stat-table'))
  await click(btn('Month')); await click(btn('Custom'))
  ok('leaving Custom and coming back keeps your last custom dates', label('From date') === '2026-11-16' && label('To date') === '2026-12-15', `${label('From date')}..${label('To date')}`)
})
await session('No data at all', () => {}, async ({ host, btn, click }) => {
  for (const m of ['Day', 'Custom']) for (const v of ['Charts', 'When', 'Recap', 'Table']) { await click(btn(m)); await click(btn(v)); if (host.querySelector('.crash')) ok(`${m} / ${v} crashed on an empty app`, false) }
  ok('Day and Custom work on an empty app, in every view', !host.querySelector('.crash') && /No time logged/.test(host.textContent))
})
console.log(errors.length ? 'window errors: ' + errors.join(' | ') : 'no uncaught window errors')
w.close(); process.exit(fails ? 1 : 0)
